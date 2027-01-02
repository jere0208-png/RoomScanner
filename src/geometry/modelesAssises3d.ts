/**
 * LES SIÈGES — des formes vraiment différentes, pas des recolorations.
 *
 * Demande du patron : « beaucoup de variété possible comme si c'était un jeu de
 * décoration ». Un canapé courbe, un scandinave de bois, un modulable au ras du
 * sol, un panoramique, un cannelé, une banquette-lit ; des fauteuils et des
 * chaises qu'on reconnaît à leur silhouette. Mêmes règles que `modeles3d` :
 * l'avant en z = −D/2, le mur en +D/2, tout tient dans la caisse.
 */
import { TEINTES, borne, composer, deplacer, tourner, type Atelier, type Matiere } from './modeles3d';
import { tonDe } from './teintes';
import { couvreLit } from './linges3d';
import { arrondir, boisDe, boudin, cintre, housseDe, flasque, galette, jonc, metalDe, piedFuseau, type Fabrique, type P2, type Peau, type V3 } from './formes3d';

/** Un coussin jeté, appuyé au dossier, tourné d'un rien ; il ne dépasse pas `haut`. */
function jete(a: Atelier, x: number, y: number, z: number, cote: number, couleur: string, lacet: number, haut: number, recul = 0.42) {
  const h = Math.min(cote, (haut - y - 0.03) / Math.cos(recul));
  a.avec(composer(deplacer(x, y, z), composer(tourner('y', lacet), tourner('x', recul))), () =>
    a.coussin(-cote / 2, cote / 2, 0, h, -0.13, 0, 'z', 'tissu', couleur, { pince: 0.07, n: 5, dos: 'simple' }),
  );
}

/**
 * LE FAUTEUIL DU SALON. Un canapé coupé à une place faisait un cube vu de côté : des bras
 * droits du sol au sommet, un dos d'aplomb. Ici les bras montent vers l'arrière et s'arrondissent
 * devant, le dos penche, et quatre pieds fuselés laissent passer le jour dessous.
 */
export const fauteuilDeSalon: Fabrique = (a, { W, D, H }, c) => {
  const peau = housseDe(c, TEINTES.terreCuite);
  const [mat, tissu] = peau;
  const hP = Math.min(0.17, H * 0.18);
  const hA = Math.min(0.46, H * 0.5);
  const hB = Math.min(0.6, H * 0.66);
  const e = borne(W * 0.15, 0.08, 0.135);
  const [av, ar] = [-D / 2, D / 2];
  const pied: Peau = ['bois', c.bois ?? TEINTES.noyer];
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const [px, pz] = [x * (W / 2 - 0.09), z > 0 ? ar - 0.17 : av + 0.12];
    a.tube([px + x * 0.045, 0.002, pz + z * 0.045], [px, hP + 0.01, pz], 0.0105, 0.021, pied[0], pied[1], { seg: 7, bouts: 'aucun' });
  }
  // Le dos : une coque qui penche, plus large que l'assise, arrondie en haut.
  const penche = Math.min(0.15, D * 0.18);
  const pente = Math.atan2(penche, H - hP);
  const hC = (H - hP) / Math.cos(pente);
  a.avec(composer(deplacer(0, H - (hC / 2) * Math.cos(pente) - 0.068 * Math.sin(pente), ar - (hC / 2) * Math.sin(pente) + 0.005), tourner('x', pente)), () =>
    galette(a, W - 0.03, hC, 0.15, peau, { n: 24, carre: 5.5, cintre: 0.02, dos: true, haut: 0.05 }));
  // Les bras.
  const bras = arrondir([[av + 0.05, hP, 0.02], [av + 0.004, hB - 0.035, 0.075], [ar - penche * 0.5 - 0.06, hB + 0.03, 0.06], [ar - penche - 0.05, hP, 0.03]]);
  for (const s of [-1, 1]) flasque(a, bras, s < 0 ? -W / 2 : W / 2 - e, s < 0 ? -W / 2 + e : W / 2, peau, 0.042);
  const [x0, x1] = [-W / 2 + e, W / 2 - e];
  const zD = ar - penche * 0.62 - 0.15;
  a.dansLOmbre(0.9, () => a.boite(x0 - 0.01, x1 + 0.01, hP, hA - 0.14, av + 0.058, zD, mat, tissu, { r: [0, 0.02, 0.02], sans: ['gauche', 'droite', 'arriere'] }));
  // L'assise, épaisse, passe un rien devant les bras ; le coussin de dos s'y pose et s'enfonce dans la coque.
  a.coussin(x0 + 0.004, x1 - 0.004, hA - 0.15, hA + 0.03, av + 0.022, zD + 0.02, 'y', mat, tissu, { bord: 0.11, coin: 0.05, dos: true, couture: true });
  a.avec(tourner('x', Math.atan2(penche, H - hP), [0, hA, zD]), () =>
    a.coussin(x0 + 0.006, x1 - 0.006, hA - 0.005, H - 0.075, zD - 0.115, zD + 0.075, 'z', mat, tissu, { bord: 0.05, coin: 0.11, dos: 'simple', couture: true }));
};

// --------------------------------------------------------------- les canapés

/** LE CANAPÉ COURBE : une assise en croissant, un dossier boudin qui l'enveloppe. */
const canapeCourbe: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, TEINTES.ecru);
  const s = Math.min(D * 0.34, W * 0.16);
  const R = (W * W * 0.25 + s * s) / (2 * s);
  const t = Math.asin(borne(W / 2 / R, 0, 0.98));
  const cz = D / 2 - R;
  // La profondeur qui touche le devant de la caisse à ses deux bouts.
  const prof = Math.min(D * 0.92, (D / 2 - R + R * Math.cos(t) + D / 2) / Math.cos(t));
  // Ses bouts ronds rentrent : on élargit d'autant, il remplit ses cotes.
  const [kx, kz] = [W / (W - 0.27 * prof), D / (D - 0.09 * prof)];
  a.avec([kx, 0, 0, 0, 0, 1, 0, 0, 0, 0, kz, (1 - kz) * (D / 2)], () => {
    const ligne = (r: number, k = 1, n = 14): P2[] => cintre(0, cz, r, r, Math.PI / 2 + t * k, Math.PI / 2 - t * k, n);
    const hS = Math.min(0.44, H * 0.58);
    const e = 0.15;
    a.dansLOmbre(0.55, () => boudin(a, ligne(R - prof * 0.52, 0.86), prof * 0.36, 0, 0.05, 'noir', TEINTES.noir, { bout: 0.1 }));
    boudin(a, ligne(R - prof / 2, 0.985), prof / 2 - 0.004, 0.05, hS - 0.12, mat, tissu, { r: 0.05, bout: prof * 0.3, dessous: true });
    boudin(a, ligne(R - e - (prof - e) / 2, 0.975), (prof - e) / 2 - 0.006, hS - 0.125, hS, mat, tissu, { r: 0.06, bout: prof * 0.3 });
    boudin(a, ligne(R - e, 0.9), e, hS - 0.2, H, mat, tissu, { r: 0.13, seg: 3, bout: 0.14, dessous: true, haut: (u) => H - 0.17 * Math.abs(2 * u - 1) ** 3 });
    if (W > 1.6) {
      const zc = (x: number) => cz + Math.sqrt(Math.max(0, (R - 2 * e) ** 2 - x * x));
      jete(a, W * 0.24, hS + 0.01, zc(W * 0.24) - 0.08, 0.38, TEINTES.argile, 0.34, H - 0.05);
      jete(a, -W * 0.26, hS + 0.01, zc(W * 0.26) - 0.08, 0.36, TEINTES.lin, -0.38, H - 0.06);
    }
  });
};

/** LE SCANDINAVE : un cadre de bois ouvert, des coussins épais posés dessus. */
const canapeScandinave: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = boisDe(c, 'naturel');
  const [mat, tissu] = housseDe(c, TEINTES.lin);
  const un = W < 1.15;
  const hS = Math.min(0.44, H * 0.55);
  const hB = Math.min(0.6, H * 0.75);
  const x = W / 2 - 0.022;
  for (const s of [-1, 1]) {
    // Le pied avant monte à l'accoudoir ; l'arrière penche avec le dossier.
    a.tube([s * x, 0.002, -D / 2 + 0.05], [s * x, hB - 0.012, -D / 2 + 0.085], 0.013, 0.02, bm, bois, { seg: 8, bouts: 'bas' });
    a.tube([s * x, 0.006, D / 2 - 0.02], [s * x, hB - 0.012, D / 2 - 0.1], 0.013, 0.02, bm, bois, { seg: 8, bouts: 'bas' });
    a.boite(s < 0 ? -W / 2 : W / 2 - 0.066, s < 0 ? -W / 2 + 0.066 : W / 2, hB - 0.014, hB + 0.012, -D / 2 + 0.03, D / 2 - 0.07, bm, bois, { r: [0.02, 0.011, 0.03], seg: 2 });
    a.boite(s * x - 0.012, s * x + 0.012, hS - 0.2, hS - 0.14, -D / 2 + 0.07, D / 2 - 0.06, bm, bois, { r: 0.005 });
  }
  const [x0, x1] = [-W / 2 + 0.05, W / 2 - 0.05];
  a.boite(x0, x1, hS - 0.19, hS - 0.135, -D / 2 + 0.06, -D / 2 + 0.085, bm, bois, { r: 0.005 });
  a.boite(x0, x1, hS - 0.15, hS - 0.13, -D / 2 + 0.08, D / 2 - 0.12, bm, bois, { sans: ['haut'] });
  // Le dossier à barreaux : on le voit quand le canapé est au milieu de la pièce.
  a.avec(tourner('x', 0.2, [0, hS - 0.1, D / 2 - 0.13]), () => {
    const z = D / 2 - 0.13;
    for (const y of [hS - 0.08, H - 0.05]) a.boite(x0 - 0.02, x1 + 0.02, y, y + 0.04, z, z + 0.022, bm, bois, { r: 0.006 });
    const n = Math.max(4, Math.round((x1 - x0) / 0.13));
    for (let k = 0; k <= n; k++) a.tube([x0 + ((x1 - x0) * k) / n, hS - 0.05, z + 0.011], [x0 + ((x1 - x0) * k) / n, H - 0.05, z + 0.011], 0.007, 0.007, bm, bois, { seg: 5, bouts: 'aucun' });
  });
  const n = un ? 1 : W > 2 ? 3 : 2;
  const l = (x1 - x0) / n;
  for (let k = 0; k < n; k++) {
    const [g0, g1] = [x0 + k * l + 0.004, x0 + (k + 1) * l - 0.004];
    a.coussin(g0, g1, hS - 0.135, hS + 0.025, -D / 2, D / 2 - 0.2, 'y', mat, tissu, { bord: 0.095, coin: 0.03, dos: true });
    a.avec(tourner('x', 0.2, [0, hS, D / 2 - 0.2]), () => a.coussin(g0, g1, hS + 0.005, H - 0.013, D / 2 - 0.34, D / 2 - 0.175, 'z', mat, tissu, { bord: 0.07, coin: 0.05, dos: 'simple' }));
  }
  if (!un) jete(a, -W / 2 + 0.33, hS + 0.02, D / 2 - 0.33, 0.4, TEINTES.terreCuite, -0.15, H);
};

/** LE MODULABLE : des blocs de mousse au ras du sol, assises profondes, dossiers bas. */
const canapeModulable: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, '#B9AE9E');
  const n = Math.max(1, Math.round(W / 0.95));
  const l = W / n;
  const hS = Math.min(0.42, H * 0.6);
  const b = 0.24;
  const o = { r: [0.055, 0.06, 0.055] as V3, seg: 3 };
  for (let k = 0; k < n; k++) {
    const [x0, x1] = [-W / 2 + k * l + 0.003, -W / 2 + (k + 1) * l - 0.003];
    const [gauche, droite] = [k === 0, k === n - 1];
    a.boite(x0 + 0.05, x1 - 0.05, 0, 0.03, -D / 2 + 0.06, D / 2 - 0.05, 'noir', TEINTES.noir, { sans: ['haut', 'bas'] });
    a.boite(x0, x1, 0.03, hS - 0.16, -D / 2, D / 2, mat, tissu, { r: [0.02, 0.012, 0.02], seg: 2, sans: ['bas'] });
    a.boite(x0, x1, hS - 0.17, H, D / 2 - b, D / 2, mat, tissu, { ...o, sans: ['bas'] });
    const [g0, g1] = [gauche && n > 1 ? x0 + b : x0, droite && n > 1 ? x1 - b : x1];
    if (gauche && n > 1) a.boite(x0, x0 + b - 0.004, hS - 0.17, H - 0.06, -D / 2, D / 2 - b - 0.004, mat, tissu, { ...o, sans: ['bas'] });
    if (droite && n > 1) a.boite(x1 - b + 0.004, x1, hS - 0.17, H - 0.06, -D / 2, D / 2 - b - 0.004, mat, tissu, { ...o, sans: ['bas'] });
    a.coussin(g0, g1, hS - 0.17, hS + 0.012, -D / 2 - 0.0, D / 2 - b, 'y', mat, tissu, { bord: 0.13, coin: 0.025, dos: true });
  }
  jete(a, -W * 0.2, hS + 0.01, D / 2 - b - 0.1, 0.48, TEINTES.ecru, 0.18, H, 0.5);
  if (n > 2) jete(a, W * 0.24, hS + 0.01, D / 2 - b - 0.1, 0.44, tonDe('#B9AE9E', 0.74), -0.2, H, 0.5);
};

/** LE PANORAMIQUE : un grand U, deux méridiennes qui avancent. */
const canapePanoramique: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, '#8A8F8C');
  const corps = Math.min(0.98, D * 0.55);
  const aile = Math.min(0.96, W * 0.3);
  const zAv = D / 2 - corps;
  const hS = Math.min(0.45, H * 0.56);
  const [hP, dDos] = [0.07, 0.2];
  for (const x of [-W / 2 + 0.08, W / 2 - 0.08]) for (const z of [-D / 2 + 0.08, D / 2 - 0.08]) a.tube([x, 0, z], [x, hP, z], 0.018, 0.018, 'noir', TEINTES.noir, { seg: 8, bouts: 'aucun' });
  const arr = { r: [0.045, 0.05, 0.045] as V3, seg: 3, sans: ['bas' as const] };
  a.boite(-W / 2, W / 2, hP, H - 0.1, D / 2 - dDos, D / 2, mat, tissu, arr);
  for (const s of [-1, 1]) {
    const [p, q] = s < 0 ? [-W / 2, -W / 2 + aile] : [W / 2 - aile, W / 2];
    a.boite(p, q, hP, hS - 0.16, -D / 2, D / 2 - dDos, mat, tissu, { r: 0.025, sans: ['bas', 'arriere'] });
    a.coussin(p + 0.002, q - 0.002, hS - 0.165, hS + 0.02, -D / 2 + 0.002, D / 2 - dDos - 0.02, 'y', mat, tissu, { bord: 0.11, coin: 0.02, dos: true });
    // L'aile a son dossier, court : on s'y allonge le dos au mur.
    a.boite(s < 0 ? -W / 2 : W / 2 - dDos, s < 0 ? -W / 2 + dDos : W / 2, hP + 0.002, H - 0.1, D / 2 - corps, D / 2 - dDos + 0.03, mat, tissu, { ...arr, sans: ['bas', 'arriere'] });
  }
  const [x0, x1] = [-W / 2 + aile, W / 2 - aile];
  a.boite(x0, x1, hP, hS - 0.16, zAv, D / 2 - dDos, mat, tissu, { r: 0.02, sans: ['bas', 'gauche', 'droite', 'arriere'] });
  const n = Math.max(1, Math.round((x1 - x0) / 0.75));
  const l = (x1 - x0) / n;
  for (let k = 0; k < n; k++) a.coussin(x0 + k * l + 0.003, x0 + (k + 1) * l - 0.003, hS - 0.165, hS + 0.02, zAv + 0.002, D / 2 - dDos - 0.02, 'y', mat, tissu, { bord: 0.11, coin: 0.02, dos: true });
  const nd = Math.max(3, Math.round((W - 2 * dDos) / 0.8));
  const ld = (W - 2 * dDos) / nd;
  for (let k = 0; k < nd; k++) a.avec(tourner('x', 0.13, [0, hS, D / 2 - dDos]), () => a.coussin(-W / 2 + dDos + k * ld + 0.004, -W / 2 + dDos + (k + 1) * ld - 0.004, hS, H - 0.03, D / 2 - dDos - 0.17, D / 2 - dDos + 0.01, 'z', mat, tissu, { bord: 0.07, coin: 0.05, n: 5, dos: 'simple' }));
  for (const [x, t, r] of [[-W / 2 + aile * 0.75, TEINTES.ecru, -0.15], [W / 2 - aile * 0.7, TEINTES.terreCuite, 0.2]] as [number, string, number][]) jete(a, x, hS + 0.02, D / 2 - dDos - 0.24, 0.42, t, r, H);
};

/** LE CANNELÉ : un dossier de boudins debout qui tourne en accoudoirs, des pieds fins de métal. */
const canapeCannele: Fabrique = (a, { W, D, H }, c) => {
  const un = W < 1.15;
  const [mat, tissu] = housseDe(c, un ? TEINTES.terreCuite : '#5E7566', 'velours');
  const [mm, metal] = metalDe(c, 'laiton');
  const hP = Math.min(0.15, H * 0.2);
  const hS = Math.min(0.45, H * 0.6);
  const e = 0.055;
  const R = Math.min(D * 0.5, 0.42, W * 0.48);
  for (const x of [-W / 2 + R * 0.55, W / 2 - R * 0.55]) for (const z of [-D / 2 + 0.1, D / 2 - R * 0.45]) piedFuseau(a, x, z, hP, 0.02, [mm, metal], 0.013);
  // Le chemin du dossier : il part devant à droite, tourne au fond, revient à gauche.
  const droit = -D / 2 + 0.05;
  const axe: P2[] = [
    [W / 2 - e, droit],
    ...cintre(W / 2 - R, D / 2 - R, R - e, R - e, 0, Math.PI / 2, 6),
    ...cintre(-W / 2 + R, D / 2 - R, R - e, R - e, Math.PI / 2, Math.PI, 6),
    [-W / 2 + e, droit],
  ];
  const longs = axe.slice(1).map((p, k) => Math.hypot(p[0] - axe[k][0], p[1] - axe[k][1]));
  const L = longs.reduce((x, y) => x + y, 0);
  const n = Math.round(L / 0.105);
  const pas = L / n;
  const au = (s: number): { p: P2; d: P2 } => {
    let k = 0;
    let q = s;
    while (k < longs.length - 1 && q > longs[k]) q -= longs[k++];
    const [p, r] = [axe[k], axe[k + 1]];
    const t = q / longs[k];
    return { p: [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t], d: [(r[0] - p[0]) / longs[k], (r[1] - p[1]) / longs[k]] };
  };
  for (let k = 0; k < n; k++) {
    const { p } = au((k + 0.5) * pas);
    const t = Math.abs(((k + 0.5) / n) * 2 - 1);
    // Plein haut au fond, il descend vers les mains.
    const h = H - 0.13 * Math.max(0, (t - 0.45) / 0.55) ** 1.5 * (un ? 1 : 1.3);
    const r = Math.min(pas * 0.53, e);
    a.tour([[r, hP + 0.02, true], [r, h - r * 0.9], [r * 0.72, h - r * 0.28], [0, h]], p[0], p[1], mat, tissu, { seg: 9 });
  }
  const dedans = (q: number, n2: number): P2[] => [[W / 2 - q, droit - 0.03], ...cintre(W / 2 - R, D / 2 - R, R - q, R - q, 0, Math.PI / 2, n2), ...cintre(-W / 2 + R, D / 2 - R, R - q, R - q, Math.PI / 2, Math.PI, n2), [-W / 2 + q, droit - 0.03]];
  // La ceinture et l'assise : un même contour, arrondi au fond comme le dossier.
  const assise = (q: number, y0: number, y1: number, r: number) => {
    const pts = dedans(q, 4);
    const ar = pts.map(([x, z]): V3 => [x, 0, z]);
    const nn = pts.map(([x, z], i): V3 => (i === 0 ? [1, 0, -0.4] : i === pts.length - 1 ? [-1, 0, -0.4] : [x - borne(x, -W / 2 + R, W / 2 - R), 0, Math.max(0, z - (D / 2 - R))]));
    const rang = (y: number, k: number): V3[] => ar.map(([x, , z]) => [x * (1 - k / (W / 2)), y, z * 1 + (z < 0 ? k : -k)]);
    a.bande(rang(y0, 0), rang(y1 - r, 0), nn, nn, mat, tissu);
    const mi = nn.map(([x, , z]): V3 => { const l = Math.hypot(x, z) || 1; return [x / l, 1, z / l]; });
    const ht = nn.map((): V3 => [0, 1, 0]);
    a.bande(rang(y1 - r, 0), rang(y1 - r * 0.3, r * 0.35), nn, mi, mat, tissu);
    a.bande(rang(y1 - r * 0.3, r * 0.35), rang(y1, r * 1.4), mi, ht, mat, tissu);
    a.polygone(rang(y1, r * 1.4), [0, 1, 0], mat, tissu);
  };
  assise(0.035, hP, hS - 0.13, 0.01);
  assise(0.085, hS - 0.13, hS, 0.05);
};

/** LA BANQUETTE-LIT : un cadre de lattes sur trois côtés, un matelas, des coussins. */
const banquetteLit: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = boisDe(c, 'chene');
  const [mat, tissu] = housseDe(c, TEINTES.ecru);
  const e = 0.045;
  const y = 0.26;
  for (const x of [-W / 2, W / 2 - e]) for (const z of [-D / 2, D / 2 - e]) a.boite(x, x + e, 0, H, z, z + e, bm, bois, { r: 0.006 });
  a.boite(-W / 2 + e, W / 2 - e, y - 0.09, y, -D / 2 + 0.008, -D / 2 + 0.034, bm, bois, { r: 0.004 });
  a.boite(-W / 2 + e, W / 2 - e, y - 0.02, y - 0.002, -D / 2 + 0.03, D / 2 - 0.03, bm, bois, { sans: ['haut'] });
  const lattes = (x0: number, x1: number, z: number) => {
    a.boite(x0, x1, H - 0.05, H - 0.004, z - 0.012, z + 0.012, bm, bois, { r: 0.004 });
    a.boite(x0, x1, y - 0.09, y - 0.04, z - 0.012, z + 0.012, bm, bois);
    const n = Math.round((x1 - x0) / 0.1);
    for (let k = 1; k < n; k++) {
      const x = x0 + ((x1 - x0) * k) / n;
      a.boite(x - 0.014, x + 0.014, y - 0.04, H - 0.05, z - 0.006, z + 0.006, bm, bois, { sans: ['haut', 'bas'] });
    }
  };
  lattes(-W / 2 + e, W / 2 - e, D / 2 - e / 2);
  for (const s of [-1, 1]) a.avec(composer(deplacer(s * (W / 2 - e / 2), 0, 0), tourner('y', Math.PI / 2)), () => lattes(-D / 2 + e, D / 2 - e, 0));
a.boite(-W / 2 + e + 0.014, W / 2 - e - 0.014, y, y + 0.18, -D / 2 + 0.032, D / 2 - e - 0.008, mat, tissu, { r: [0.03, 0.035, 0.03], seg: 2, sans: ['bas', 'arriere'] });
  couvreLit(a, -W / 2 + e + 0.006, W / 2 - e - 0.006, y + 0.05, y + 0.19, -D / 2 + 0.01, D / 2 - e - 0.008, tonDe(tissu, 0.94), mat);
  const yA = y + 0.19;
  const n = Math.max(2, Math.round(W / 0.66));
  const teintes = [TEINTES.ardoiseBleue, TEINTES.lin, TEINTES.terreCuite, TEINTES.sauge];
  for (let k = 0; k < n; k++) jete(a, -W / 2 + e + ((k + 0.5) * (W - 2 * e)) / n, yA, D / 2 - e - 0.13, 0.46, teintes[k % 4], (k % 2 ? 1 : -1) * 0.06, H, 0.3);
};

// -------------------------------------------------------------- les fauteuils

/** LE FAUTEUIL COQUE : une corolle qui enveloppe, sur un pied tournant. */
const fauteuilCoque: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, TEINTES.ecru);
  const [mm, metal] = metalDe(c, 'noir');
  const hS = Math.min(0.43, H * 0.56);
  const R = Math.min(W, D) / 2;
  const [sx, sz] = [W / (2 * R), D / (2 * R)];
  a.tour([[0, 0], [R * 0.52, 0, true], [R * 0.52, 0.014], [R * 0.44, 0.022], [0, 0.026]], 0, 0, mm, metal, { seg: 24 });
  a.tube([0, 0.02, 0], [0, 0.17, 0], 0.028, 0.028, mm, metal, { seg: 10, bouts: 'aucun' });
  // Le dessous, en bol.
  a.tour([[0, 0.14], [R * 0.5, 0.15], [R * 0.8, 0.22], [R * 0.95, hS - 0.08], [R * 0.95, hS - 0.05, true]], 0, 0, mat, tissu, { seg: 24, sx, sz });
  // La galette.
  a.tour([[R * 0.8, hS - 0.08], [R * 0.82, hS - 0.03], [R * 0.72, hS + 0.012], [R * 0.4, hS + 0.026], [0, hS + 0.028]], 0, -D * 0.03, mat, tissu, { seg: 20, sx, sz });
  // Le dossier : un boudin aux deux tiers du tour, haut au fond, bas aux mains.
  const e = R * 0.15;
  const t = Math.PI * 0.69;
  boudin(a, cintre(0, 0, (R - e) * sx, (R - e) * sz, Math.PI / 2 + t, Math.PI / 2 - t, 16), e, hS - 0.1, H, mat, tissu, { r: e * 0.96, seg: 3, bout: e * 0.9, dessous: true, haut: (u) => H - (H - hS - 0.14) * Math.abs(2 * u - 1) ** 2.2 });
};

/** LE FAUTEUIL À OREILLES : haut dossier, deux joues, un coussin de reins. */
const fauteuilOreilles: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, TEINTES.sauge);
  const [bm, bois] = boisDe(c, 'noyer');
  const hP = 0.17;
  const hS = Math.min(0.46, H * 0.44);
  const b = Math.min(0.13, W * 0.17);
  for (const x of [-1, 1]) for (const z of [-D / 2 + 0.08, D / 2 - 0.1]) piedFuseau(a, x * (W / 2 - 0.08), z, hP, 0.02, [bm, bois], 0.018);
  a.boite(-W / 2 + 0.01, W / 2 - 0.01, hP - 0.01, hS - 0.12, -D / 2 + 0.02, D / 2 - 0.06, mat, tissu, { r: 0.025, seg: 2 });
  a.coussin(-W / 2 + b, W / 2 - b, hS - 0.125, hS + 0.02, -D / 2, D / 2 - 0.2, 'y', mat, tissu, { bord: 0.08, coin: 0.04, dos: true, couture: true });
  const pente = 0.135;
  a.avec(tourner('x', pente, [0, hS - 0.1, D / 2 - 0.2]), () => {
    const h = hS - 0.1 + (H - hS + 0.1) / Math.cos(pente) - 0.022;
    a.boite(-W / 2 + 0.035, W / 2 - 0.035, hS - 0.14, h, D / 2 - 0.2, D / 2 - 0.08, mat, tissu, { r: [0.07, 0.08, 0.05], seg: 3 });
    // Les oreilles : elles partent du haut du dossier et meurent sur l'accoudoir.
    for (const s of [-1, 1]) a.avec(tourner('y', s * 0.16, [s * (W / 2 - 0.06), 0, D / 2 - 0.14]), () => a.boite(s < 0 ? -W / 2 + 0.03 : W / 2 - 0.1, s < 0 ? -W / 2 + 0.1 : W / 2 - 0.03, hS + 0.14, h - 0.03, D / 2 - 0.36, D / 2 - 0.1, mat, tissu, { r: [0.034, 0.07, 0.06], seg: 3 }));
    a.coussin(-W / 2 + b + 0.03, W / 2 - b - 0.03, hS + 0.03, hS + 0.33, D / 2 - 0.32, D / 2 - 0.17, 'z', 'tissu', TEINTES.ecru, { pince: 0.05, n: 5, dos: 'simple' });
  });
  for (const s of [-1, 1]) a.boite(s < 0 ? -W / 2 : W / 2 - b, s < 0 ? -W / 2 + b : W / 2, hP, hS + 0.17, -D / 2 + 0.03, D / 2 - 0.1, mat, tissu, { r: [0.055, 0.06, 0.055], seg: 3, sans: ['bas'] });
};

/** LE FAUTEUIL À BASCULE : une coque matelassée sur deux patins de bois. */
const fauteuilBascule: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, TEINTES.lin);
  const [bm, bois] = boisDe(c, 'naturel');
  const hS = Math.min(0.42, H * 0.45);
  const x = W / 2 - 0.05;
  const R = D * 1.15;
  const patin = (z: number) => R - Math.sqrt(R * R - z * z) + 0.013;
  for (const s of [-1, 1]) {
    jonc(a, Array.from({ length: 10 }, (_, k): V3 => { const z = -D / 2 + 0.006 + (k * (D - 0.012)) / 9; return [s * x, patin(z), z]; }), 0.013, bm, bois, { seg: 6 });
    a.tube([s * x, patin(-D * 0.24), -D * 0.24], [s * (x - 0.07), hS - 0.07, -D * 0.2], 0.011, 0.014, bm, bois, { seg: 7, bouts: 'aucun' });
    a.tube([s * x, patin(D * 0.27), D * 0.27], [s * (x - 0.07), hS - 0.07, D * 0.12], 0.011, 0.014, bm, bois, { seg: 7, bouts: 'aucun' });
  }
  a.tube([-x + 0.02, 0.15, D * 0.22], [x - 0.02, 0.15, D * 0.22], 0.009, 0.009, bm, bois, { seg: 6, bouts: 'aucun' });
  a.boite(-W / 2 + 0.06, W / 2 - 0.06, hS - 0.1, hS - 0.05, -D * 0.34, D * 0.2, mat, tissu, { r: 0.022, seg: 2 });
  a.coussin(-W / 2 + 0.04, W / 2 - 0.04, hS - 0.06, hS + 0.03, -D * 0.38, D * 0.17, 'y', mat, tissu, { bord: 0.05, coin: 0.07, dos: true });
  a.avec(tourner('x', 0.34, [0, hS, D * 0.12]), () => {
    const h = hS + (H - hS) / Math.cos(0.34) + 0.011;
    a.boite(-W / 2 + 0.03, W / 2 - 0.03, hS - 0.06, h, D * 0.12, D * 0.12 + 0.07, mat, tissu, { r: [0.08, 0.1, 0.032], seg: 3 });
    a.coussin(-W / 2 + 0.06, W / 2 - 0.06, hS, h - 0.05, D * 0.12 - 0.07, D * 0.12 + 0.02, 'z', mat, tissu, { bord: 0.03, coin: 0.06, dos: true });
  });
  for (const s of [-1, 1]) a.boite(s < 0 ? -W / 2 : W / 2 - 0.06, s < 0 ? -W / 2 + 0.06 : W / 2, hS + 0.14, hS + 0.17, -D * 0.28, D * 0.24, bm, bois, { r: [0.02, 0.013, 0.03], seg: 2 });
  for (const s of [-1, 1]) a.tube([s * (x - 0.05), hS - 0.07, -D * 0.2], [s * (W / 2 - 0.03), hS + 0.145, -D * 0.22], 0.011, 0.011, bm, bois, { seg: 6, bouts: 'aucun' });
};

/** L'ŒUF SUSPENDU : une nacelle tressée à son arceau, un gros coussin dedans. */
const fauteuilSuspendu: Fabrique = (a, { W, D, H }, c) => {
  const [mm, metal] = metalDe(c, 'noir');
  const osier = '#C39A6B';
  const [mat, tissu] = housseDe(c, TEINTES.linge);
  const r = 0.02;
  // Le pied : un anneau au sol, et le mât qui se courbe au-dessus de la nacelle.
  const Rp = D / 2 - r;
  jonc(a, cintre(0, 0, W / 2 - r, Rp, 0, Math.PI * 2, 22).slice(0, -1).map(([x, z]): V3 => [x, r, z]), r, mm, metal, { seg: 6, ferme: true });
  const mat3: V3[] = [[0, r, Rp], [0, H * 0.6, Rp - 0.01], [0, H * 0.78, Rp - 0.05], [0, H * 0.9, Rp - 0.15], [0, H * 0.97, Rp - 0.3], [0, H - 0.024, 0.08], [0, H - 0.05, 0]];
  jonc(a, mat3, r, mm, metal, { seg: 8 });
  const [yB, yH] = [H * 0.17, H * 0.82];
  a.tube([0, yH - 0.01, 0], [0, H - 0.04, 0], 0.005, 0.005, mm, metal, { seg: 5, bouts: 'aucun' });
  // La nacelle : des brins debout et des cercles, ouverte devant.
  const ym = (yB + yH) / 2;
  const [hx, hy, hz] = [Math.min(W * 0.4, 0.44), (yH - yB) / 2, Math.min(D * 0.36, 0.38)];
  const sur = (u: number, v: number): V3 => [hx * Math.cos(v) * Math.sin(u), ym + hy * Math.sin(v), hz * Math.cos(v) * Math.cos(u)];
  const ouvert = 1.95;
  const nu = 14;
  for (let k = 0; k <= nu; k++) {
    const u = -ouvert + (2 * ouvert * k) / nu;
    const bord = k === 0 || k === nu;
    jonc(a, Array.from({ length: 7 }, (_, j) => sur(u, -Math.PI / 2 + 0.06 + (j * (Math.PI - 0.12)) / 6)), bord ? 0.012 : 0.0055, 'bois', osier, { seg: bord ? 5 : 3 });
  }
  for (const v of [-1, -0.5, 0, 0.5, 1]) jonc(a, Array.from({ length: 12 }, (_, k) => sur(-ouvert + (2 * ouvert * k) / 11, v)), 0.005, 'bois', osier, { seg: 3 });
  a.tour([[0, yB + 0.05], [hx * 0.62, yB + 0.11], [hx * 0.8, yB + 0.24], [hx * 0.62, yB + 0.3], [0, yB + 0.27]], 0, 0.02, mat, tissu, { seg: 18, sz: hz / hx });
  a.avec(tourner('x', 0.22, [0, yB + 0.3, 0.1]), () => a.coussin(-hx * 0.62, hx * 0.62, yB + 0.26, yB + 0.74, 0.06, 0.24, 'z', mat, tissu, { bord: 0.07, coin: 0.14, dos: 'simple' }));
};

// ---------------------------------------------------------------- les chaises

/** Une coque moulée : un profil d'assise et de dossier tiré en largeur, ses bords relevés. */
function coqueMoulee(a: Atelier, W: number, hS: number, H: number, zA: number, zD: number, mat: Matiere, couleur: string) {
  // Le profil, du bord de l'assise au haut du dossier : [z, y, demi-largeur, relevé du bord].
  const L = zD - zA;
  const dh = H - 0.003 - hS;
  const prof: [number, number, number, number][] = [
    [zA, hS - 0.022, 0.3, 0], [zA + L * 0.008, hS - 0.014, 0.375, 0.001], [zA + L * 0.028, hS - 0.005, 0.43, 0.003], [zA + L * 0.075, hS, 0.473, 0.008], [zA + L * 0.32, hS - 0.012, 0.5, 0.022], [zA + L * 0.62, hS - 0.016, 0.5, 0.045],
    [zA + L * 0.79, hS + 0.015, 0.5, 0.06], [zA + L * 0.875, hS + 0.09, 0.492, 0.06], [zA + L * 0.925, hS + dh * 0.5, 0.475, 0.045], [zD - 0.011, hS + dh * 0.76, 0.455, 0.034], [zD - 0.007, hS + dh * 0.875, 0.425, 0.026], [zD - 0.004, hS + dh * 0.945, 0.38, 0.02], [zD - 0.001, hS + dh * 0.985, 0.32, 0.014], [zD, hS + dh, 0.24, 0.01],
  ];
  const U = [-1, -0.86, -0.5, 0, 0.5, 0.86, 1];
  const n = prof.length;
  const P = (j: number, i: number, e: number): V3 => {
    const [z, y, w, rel] = prof[j];
    const u = U[i];
    const [zp, yp] = [prof[Math.min(n - 1, j + 1)], prof[Math.max(0, j - 1)]];
    const [dz, dy] = [zp[0] - yp[0], zp[1] - yp[1]];
    const l = Math.hypot(dz, dy) || 1;
    // La normale vers le creux du siège.
    const [nz, ny] = [-dy / l, dz / l];
    const r = rel * Math.abs(u) ** 2.4 - e;
    return [u * w * W, y + ny * r, z + nz * r];
  };
  for (const [e, s] of [[0, 1], [0.008, -1]]) {
    for (let j = 0; j + 1 < n; j++) {
      const rang = (k: number): V3[] => U.map((_, i) => P(k, i, e));
      const nor = (k: number): V3[] => U.map((u) => {
        const [zp, yp] = [prof[Math.min(n - 1, k + 1)], prof[Math.max(0, k - 1)]];
        const [dz, dy] = [zp[0] - yp[0], zp[1] - yp[1]];
        const l = Math.hypot(dz, dy) || 1;
        return [-u * 0.5 * s, (dz / l) * s, (-dy / l) * s];
      });
      a.bande(rang(j), rang(j + 1), nor(j), nor(j + 1), mat, couleur, false);
    }
  }
  // Le chant, tout autour : sans lui, la coque est une feuille de papier.
  const tour: [number, number][] = [...prof.map((_, j): [number, number] => [j, 0]), ...U.slice(1).map((_, i): [number, number] => [n - 1, i + 1]), ...prof.slice(0, -1).map((_, j): [number, number] => [n - 2 - j, U.length - 1]), ...U.slice(1, -1).map((_, i): [number, number] => [0, U.length - 2 - i])];
  const c0 = tour.map(([j, i]) => P(j, i, 0));
  const c1 = tour.map(([j, i]) => P(j, i, 0.008));
  const nn = tour.map(([j, i]): V3 => [U[i], j === 0 ? -0.6 : j === n - 1 ? 1 : 0, j === 0 ? -1 : 0]);
  a.bande(c0, c1, nn, nn, mat, couleur);
}

/** LA COQUE : une assise moulée d'un seul jet, quatre pieds de bois écartés. */
const chaiseCoque: Fabrique = (a, { W, D, H }, c) => {
  const coque = c.teinte ?? TEINTES.laque;
  const pied = boisDe(c, 'naturel');
  const hS = Math.min(0.46, H * 0.55);
  coqueMoulee(a, W, hS, H, -D / 2 + 0.004, D / 2 - 0.014, 'laque', coque);
  const zc = -0.02;
  for (const x of [-1, 1]) for (const z of [-1, 1]) a.tube([x * (W / 2 - 0.02), 0.003, zc + z * (D / 2 - 0.045)], [x * W * 0.24, hS - 0.03, zc + z * D * 0.2], 0.009, 0.015, pied[0], pied[1], { seg: 8, bouts: 'bas' });
  for (const s of [-1, 1]) {
    a.tube([-W * 0.27, hS - 0.05, zc + s * D * 0.23], [W * 0.27, hS - 0.05, zc + s * D * 0.23], 0.005, 0.005, 'noir', TEINTES.noir, { seg: 5, bouts: 'aucun' });
    a.tube([s * W * 0.27, hS - 0.05, zc - D * 0.23], [s * W * 0.27, hS - 0.05, zc + D * 0.23], 0.005, 0.005, 'noir', TEINTES.noir, { seg: 5, bouts: 'aucun' });
  }
};

/** LA CHAISE CANNÉE : bois courbé, assise ronde et dossier de cannage. */
const chaiseCannee: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = c.teinte ? (['laque', c.teinte] as Peau) : boisDe(c, 'noir');
  const canne = '#CDB894';
  const hS = Math.min(0.46, H * 0.55);
  const R = W / 2 - 0.02;
  const zc = -D / 2 + R + 0.01;
  // L'assise : un cerceau, le cannage dedans.
  a.tour([[R * 0.86, hS - 0.03, true], [R, hS - 0.03, true], [R, hS - 0.006], [R - 0.01, hS], [R * 0.86, hS, true], [R * 0.86, hS - 0.03, true]], 0, zc, bm, bois, { seg: 22 });
  a.tour([[R * 0.862, hS - 0.007, true], [0, hS - 0.009]], 0, zc, 'papier', canne, { seg: 22 });
  for (const [x, z, ex, ez] of [[-0.64, -0.62, -0.03, -0.0], [0.64, -0.62, 0.03, -0.0]] as [number, number, number, number][]) a.tube([x * R + ex, 0.003, zc + z * R + ez], [x * R, hS - 0.02, zc + z * R], 0.009, 0.014, bm, bois, { seg: 7, bouts: 'bas' });
  // L'arceau du dossier : il part du sol, monte, tourne en haut et redescend.
  const zPied = D / 2 - 0.016;
  const zB = zc + R * 0.72;
  const zH = D / 2 - 0.018;
  const w = W * 0.4;
  const hR = H - 0.014;
  const arceau: V3[] = [[-w * 1.02, 0.004, zPied], [-w * 0.94, hS, zB], [-w, hS + (H - hS) * 0.62, zB + (zH - zB) * 0.62]];
  for (let k = 1; k <= 7; k++) {
    const t = Math.PI - (k * Math.PI) / 8;
    const y = hS + (H - hS) * 0.62 + (hR - hS - (H - hS) * 0.62) * Math.sin(t);
    arceau.push([w * Math.cos(t), y, zB + (zH - zB) * ((y - hS) / (H - hS))]);
  }
  arceau.push(...arceau.slice(0, 3).reverse().map(([x, y, z]): V3 => [-x, y, z]));
  jonc(a, arceau, 0.013, bm, bois, { seg: 7 });
  // Le cannage du dossier, et la traverse qui le tend.
  const y0 = hS + 0.07;
  const zA = (y: number) => zB + (zH - zB) * ((y - hS) / (H - hS));
  a.tube([-w * 0.96, y0, zA(y0)], [w * 0.96, y0, zA(y0)], 0.009, 0.009, bm, bois, { seg: 6, bouts: 'aucun' });
  const toile: V3[] = [[-w * 0.95, y0, zA(y0)], [w * 0.95, y0, zA(y0)], ...arceau.slice(3, -3).reverse().map(([x, y]): V3 => [x * 0.97, y - 0.008, zA(y - 0.008)])];
  a.polygone(toile, [0, 0.25, -1], 'papier', canne);
  a.polygone(toile.map(([x, y, z]): V3 => [x, y, z + 0.003]), [0, -0.25, 1], 'papier', canne);
};

/** LA CHAISE DE MÉTAL : tôle pliée, dossier ajouré, pieds en équerre. */
const chaiseMetal: Fabrique = (a, { W, D, H }, c) => {
  const t = c.teinte ?? TEINTES.anthracite;
  const mat: Matiere = 'noir';
  const hS = Math.min(0.45, H * 0.54);
  a.boite(-W / 2 + 0.03, W / 2 - 0.03, hS - 0.03, hS, -D / 2 + 0.02, D / 2 - 0.06, mat, t, { r: [0.03, 0.01, 0.03], seg: 2 });
  for (const x of [-1, 1]) {
    a.bloc([[x * W / 2 - (x > 0 ? 0.03 : 0), 0, -D / 2], [x * W / 2 + (x > 0 ? 0 : 0.03), 0, -D / 2], [x * W / 2 + (x > 0 ? 0 : 0.03), 0, -D / 2 + 0.03], [x * W / 2 - (x > 0 ? 0.03 : 0), 0, -D / 2 + 0.03],
      [x * (W / 2 - 0.05) - 0.022, hS - 0.01, -D / 2 + 0.03], [x * (W / 2 - 0.05) + 0.022, hS - 0.01, -D / 2 + 0.03], [x * (W / 2 - 0.05) + 0.022, hS - 0.01, -D / 2 + 0.07], [x * (W / 2 - 0.05) - 0.022, hS - 0.01, -D / 2 + 0.07]], mat, t);
    a.tube([x * (W / 2 - 0.015), 0.006, D / 2 - 0.018], [x * (W / 2 - 0.045), hS, D / 2 - 0.085], 0.013, 0.013, mat, t, { seg: 7, bouts: 'bas' });
  }
  // Le dossier : un tube cintré d'un trait, de l'assise à l'assise, et une lame de tôle large au milieu, plus étroite en bas.
  const pente = Math.atan2(0.055, H - 0.09 - hS);
  a.avec(tourner('x', pente, [0, hS, D / 2 - 0.085]), () => {
    const z = D / 2 - 0.085;
    const [xA, h, q] = [W / 2 - 0.045, H - 0.012, 0.075];
    const moitie: V3[] = [[xA, hS - 0.01, z], [xA - 0.006, h - q, z], ...[1, 2, 3].map((k): V3 => [xA - 0.006 - q + q * Math.cos((k * Math.PI) / 6), h - q + q * Math.sin((k * Math.PI) / 6), z])];
    jonc(a, [...moitie, ...moitie.slice().reverse().map(([x, y, zz]): V3 => [-x, y, zz])], 0.0125, mat, t, { seg: 7 });
    const [lb, lh] = [Math.min(0.055, W * 0.12), Math.min(0.1, W * 0.22)];
    a.bloc([[-lb, hS - 0.02, z - 0.005], [lb, hS - 0.02, z - 0.005], [lb, hS - 0.02, z + 0.005], [-lb, hS - 0.02, z + 0.005], [-lh, h - 0.008, z - 0.005], [lh, h - 0.008, z - 0.005], [lh, h - 0.008, z + 0.005], [-lh, h - 0.008, z + 0.005]], mat, t);
  });
  for (const [p, q] of [[[-1, -1], [1, 1]], [[1, -1], [-1, 1]]]) a.tube([p[0] * (W / 2 - 0.03), hS * 0.42, p[1] * (D / 2 - 0.035)], [q[0] * (W / 2 - 0.03), hS * 0.42, q[1] * (D / 2 - 0.035)], 0.005, 0.005, mat, t, { seg: 5, bouts: 'aucun' });
};

/** LA CHAISE À BARREAUX : un haut dossier d'échalas fins, une assise creusée. */
const chaiseBarreaux: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = c.teinte ? (['laque', c.teinte] as Peau) : boisDe(c, 'boisnoir');
  const hS = Math.min(0.45, H * 0.5);
  a.boite(-W / 2 + 0.005, W / 2 - 0.005, hS - 0.035, hS, -D / 2, D / 2 - 0.06, bm, bois, { r: [0.06, 0.014, 0.06], seg: 3 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) a.tube([x * (W / 2 - 0.012), 0.004, z * (D / 2 - 0.016) - (z > 0 ? 0 : -0.01)], [x * (W / 2 - 0.07), hS - 0.03, z * (D / 2 - 0.1)], 0.009, 0.016, bm, bois, { seg: 7, bouts: 'bas' });
  for (const x of [-1, 1]) a.tube([x * (W / 2 - 0.04), 0.17, -D * 0.32], [x * (W / 2 - 0.04), 0.17, D * 0.34], 0.008, 0.008, bm, bois, { seg: 6, bouts: 'aucun' });
  a.tube([-W / 2 + 0.04, 0.17, 0], [W / 2 - 0.04, 0.17, 0], 0.008, 0.008, bm, bois, { seg: 6, bouts: 'aucun' });
  const n = 7;
  const haut = cintre(0, D / 2 - 0.17, W / 2 - 0.02, 0.15, Math.PI - 0.42, 0.42, n - 1);
  for (let k = 0; k < n; k++) {
    const u = (2 * k) / (n - 1) - 1;
    const bord = k === 0 || k === n - 1;
    a.tube([u * (W / 2 - 0.055), hS - 0.005, D / 2 - 0.085 - 0.03 * u * u], [haut[k][0] * 0.97, H - 0.03, haut[k][1]], bord ? 0.011 : 0.007, bord ? 0.011 : 0.007, bm, bois, { seg: 6, bouts: 'aucun' });
  }
  boudin(a, cintre(0, D / 2 - 0.17, W / 2 - 0.016, 0.155, Math.PI - 0.34, 0.34, 8), 0.011, H - 0.055, H, bm, bois, { r: 0.009, seg: 1, dessous: true });
};

/** LA CHAISE HOUSSÉE : assise et dossier rembourrés d'une même étoffe, des pieds fins de métal. */
const chaiseHoussee: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, TEINTES.lin, 'velours');
  const [mm, metal] = metalDe(c, 'noir');
  const hS = Math.min(0.48, H * 0.57);
  for (const x of [-1, 1]) for (const z of [-1, 1]) a.tube([x * (W / 2 - 0.012), 0.003, z * (D / 2 - 0.014)], [x * (W / 2 - 0.08), hS - 0.08, z * (D / 2 - 0.11)], 0.008, 0.012, mm, metal, { seg: 7, bouts: 'bas' });
  a.coussin(-W / 2 + 0.006, W / 2 - 0.006, hS - 0.09, hS + 0.01, -D / 2 + 0.004, D / 2 - 0.06, 'y', mat, tissu, { bord: 0.06, coin: 0.1, creux: 0.85 });
  // Le dossier enveloppe les reins : un boudin cintré, plus haut au milieu.
  const e = 0.032;
  const axe = cintre(0, D / 2 - 0.2, W / 2 - e, 0.2 - e, Math.PI + 0.35, -0.35, 12);
  boudin(a, axe, e, hS - 0.03, H, mat, tissu, { r: e * 0.95, bout: e * 0.9, dessous: true, haut: (u) => H - (H - hS - 0.19) * Math.abs(2 * u - 1) ** 3.2 });
};

/** LA CHAISE LUGE : un tube d'acier plié d'un trait, cuir ou cannage tendu. */
const chaiseLuge: Fabrique = (a, { W, D, H }, c) => {
  const [mm, metal] = metalDe(c, 'acier');
  const [mat, tissu] = housseDe(c, tonDe('#7B5240', 1.13), 'cuir');
  const hS = Math.min(0.46, H * 0.55);
  const r = 0.012;
  const x = W / 2 - r;
  // D'un trait : le dossier, l'assise, le devant, le sol, et l'autre côté.
  const cote = (s: number): V3[] => [[s * x, H - 0.003, D / 2 - r], [s * x, hS + 0.02, D / 2 - 0.1], [s * x, hS - 0.01, D / 2 - 0.125], [s * x, hS - 0.014, D / 2 - 0.16], [s * x, hS - 0.014, -D / 2 + 0.08], [s * x, hS - 0.024, -D / 2 + 0.035], [s * x, hS - 0.06, -D / 2 + r + 0.002], [s * x, 0.06, -D / 2 + r + 0.002], [s * x, 0.025, -D / 2 + 0.03], [s * x, r + 0.001, -D / 2 + 0.07], [s * x, r + 0.001, D / 2 - 0.08], [s * (x - 0.012), r + 0.001, D / 2 - 0.045], [s * (x - 0.04), r + 0.001, D / 2 - 0.035]];
  jonc(a, [...cote(-1), ...cote(1).reverse()], r, mm, metal, { seg: 8 });
  a.boite(-x + 0.004, x - 0.004, hS - 0.022, hS + 0.004, -D / 2 + 0.05, D / 2 - 0.12, mat, tissu, { r: [0.02, 0.01, 0.02], seg: 2 });
  const pente = Math.atan2(0.088, H - hS);
  a.avec(tourner('x', pente, [0, hS, D / 2 - 0.1]), () => a.boite(-x + 0.004, x - 0.004, hS + 0.13, H - 0.012, D / 2 - 0.112, D / 2 - 0.09, mat, tissu, { r: [0.02, 0.02, 0.009], seg: 2 }));
};

/** LA PLIANTE : deux cadres croisés, des lattes ; celle qu'on sort quand on est huit. */
const chaisePliante: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = c.teinte ? (['laque', c.teinte] as Peau) : boisDe(c, 'chene');
  const hS = Math.min(0.45, H * 0.57);
  const e = 0.011;
  const barre = (x: number, p: [number, number], q: [number, number]) => {
    const [dy, dz] = [q[0] - p[0], q[1] - p[1]];
    const l = Math.hypot(dy, dz);
    const [ny, nz] = [(-dz / l) * 0.014, (dy / l) * 0.014];
    a.bloc([[x - e, p[0] - ny, p[1] - nz], [x + e, p[0] - ny, p[1] - nz], [x + e, p[0] + ny, p[1] + nz], [x - e, p[0] + ny, p[1] + nz], [x - e, q[0] - ny, q[1] - nz], [x + e, q[0] - ny, q[1] - nz], [x + e, q[0] + ny, q[1] + nz], [x - e, q[0] + ny, q[1] + nz]], bm, bois);
  };
  for (const s of [-1, 1]) {
    barre(s * (W / 2 - e), [0.014, -D / 2 + 0.016], [H - 0.015, D / 2 - 0.016]);
    barre(s * (W / 2 - 3.4 * e), [0.014, D / 2 - 0.016], [hS - 0.02, -D / 2 + 0.06]);
  }
  for (const z of [-D / 2 + 0.08, D / 2 - 0.06]) a.boite(-W / 2 + 0.03, W / 2 - 0.03, 0.08, 0.1, z - 0.008, z + 0.008, bm, bois);
  const n = 7;
  const [z0, z1] = [-D / 2 + 0.02, D / 2 - 0.13];
  for (let k = 0; k < n; k++) a.boite(-W / 2 + 0.024, W / 2 - 0.024, hS - 0.012, hS, z0 + (k * (z1 - z0)) / n + 0.004, z0 + ((k + 1) * (z1 - z0)) / n - 0.004, bm, bois, { sans: ['gauche', 'droite'] });
  for (const u of [0.66, 0.86]) {
    const [y, z] = [0.014 + (H - 0.029) * u, -D / 2 + 0.016 + (D - 0.032) * u];
    a.avec(tourner('x', 0.4, [0, y, z]), () => a.boite(-W / 2 + 0.02, W / 2 - 0.02, y, y + 0.075, z - 0.006, z + 0.006, bm, bois, { r: 0.004 }));
  }
};

/** LE TABOURET À DOSSIER : une assise garnie, un repose-pieds, quatre pieds fins. */
const tabouretDossier: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, '#7B5240', 'cuir');
  const [mm, metal] = metalDe(c, 'noir');
  const hS = Math.min(H - 0.22, 0.66);
  const pied = (x: number, z: number, y: number): V3 => { const t = 1 - y / (hS - 0.05); return [x * (W / 2 - 0.085 + 0.073 * t), y, z * (D / 2 - 0.085 + 0.071 * t)]; };
  for (const x of [-1, 1]) for (const z of [-1, 1]) a.tube(pied(x, z, 0.004), pied(x, z, hS - 0.05), 0.01, 0.01, mm, metal, { seg: 7, bouts: 'bas' });
  const y = 0.24;
  for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) a.tube(pied(p[0], p[1], y), pied(q[0], q[1], y), 0.008, 0.008, mm, metal, { seg: 6, bouts: 'aucun' });
  a.coussin(-W / 2 + 0.03, W / 2 - 0.03, hS - 0.07, hS + 0.008, -D / 2 + 0.02, D / 2 - 0.045, 'y', mat, tissu, { bord: 0.045, coin: 0.09, creux: 0.85 });
  const e = 0.022;
  boudin(a, cintre(0, D / 2 - 0.16, W / 2 - 0.02 - e, 0.155 - e, Math.PI + 0.1, -0.1, 10), e, hS + 0.05, H, mat, tissu, { r: e * 0.95, bout: e * 0.9, dessous: true, haut: (u) => H - 0.07 * Math.abs(2 * u - 1) ** 3 });
  for (const s of [-1, 1]) a.tube([s * W * 0.2, hS - 0.05, D / 2 - 0.07], [s * W * 0.22, hS + 0.1, D / 2 - 0.03], 0.008, 0.008, mm, metal, { seg: 6, bouts: 'aucun' });
};

/** LE TABOURET D'ATELIER : tôle et tube, empilable. */
const tabouretMetal: Fabrique = (a, { W, D, H }, c) => {
  const t = c.teinte ?? TEINTES.anthracite;
  const s = W * 0.37;
  a.boite(-s, s, H - 0.03, H, -s, s, 'noir', t, { r: [0.03, 0.012, 0.03], seg: 2 });
  a.boite(-0.05, 0.05, H - 0.001, H + 0.0, -0.012, 0.012, 'noir', TEINTES.noir, { r: 0 });
  const pied = (x: number, z: number, y: number): V3 => { const k = 1 - y / H; return [x * (s - 0.03 + (W / 2 - s + 0.016) * k), y, z * (s - 0.03 + (D / 2 - s + 0.016) * k)]; };
  for (const x of [-1, 1]) for (const z of [-1, 1]) a.tube(pied(x, z, 0.004), pied(x, z, H - 0.02), 0.012, 0.018, 'noir', t, { seg: 6, bouts: 'bas' });
  const y = H * 0.36;
  for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) a.tube(pied(p[0], p[1], y), pied(q[0], q[1], y), 0.007, 0.007, 'noir', t, { seg: 5, bouts: 'aucun' });
};

/** LE FAUTEUIL DE JEU : baquet haut, joues colorées, coussins de tête et de reins. */
const fauteuilJeu: Fabrique = (a, { W, D, H }, c) => {
  const accent = c.teinte ?? TEINTES.ardoiseBleue;
  const noir = TEINTES.noir;
  const R = Math.min(W, D) / 2 - 0.03;
  for (let k = 0; k < 5; k++) {
    const t = (k / 5) * Math.PI * 2 + 0.3;
    const [x, z] = [Math.sin(t) * R, Math.cos(t) * R];
    a.tube([0, 0.085, 0], [x, 0.065, z], 0.022, 0.015, 'noir', noir, { seg: 6, bouts: 'haut' });
    a.tube([x - 0.02, 0.028, z], [x + 0.02, 0.028, z], 0.028, 0.028, 'noir', noir, { seg: 6 });
  }
  const hS = Math.min(0.5, H * 0.4);
  a.tube([0, 0.09, 0], [0, hS - 0.09, 0], 0.026, 0.026, 'noir', TEINTES.anthracite, { seg: 9, bouts: 'aucun' });
  a.coussin(-W / 2 + 0.09, W / 2 - 0.09, hS - 0.1, hS + 0.005, -D / 2 + 0.03, D / 2 - 0.16, 'y', 'cuir', noir, { bord: 0.06, coin: 0.05, creux: 0.85 });
  for (const s of [-1, 1]) a.avec(tourner('z', s * -0.28, [s * (W / 2 - 0.1), hS, 0]), () => a.boite(s * (W / 2 - 0.1) - 0.032, s * (W / 2 - 0.1) + 0.032, hS - 0.06, hS + 0.035, -D / 2 + 0.06, D / 2 - 0.18, 'cuir', accent, { r: [0.028, 0.03, 0.04], seg: 2 }));
  a.avec(tourner('x', 0.13, [0, hS, D / 2 - 0.2]), () => {
    const [z, h] = [D / 2 - 0.2, hS + (H - hS) / Math.cos(0.13) - 0.016];
    a.boite(-W * 0.21, W * 0.21, hS - 0.03, h, z, z + 0.085, 'cuir', noir, { r: [0.08, 0.09, 0.03], seg: 3 });
    for (const s of [-1, 1]) a.avec(tourner('y', s * 0.4, [s * W * 0.2, 0, z + 0.04]), () => a.boite(s < 0 ? -W * 0.34 : W * 0.17, s < 0 ? -W * 0.17 : W * 0.34, hS + 0.02, hS + (h - hS) * 0.78, z + 0.005, z + 0.07, 'cuir', accent, { r: [0.05, 0.1, 0.028], seg: 2 }));
    a.coussin(-0.13, 0.13, h - 0.24, h - 0.1, z - 0.07, z + 0.01, 'z', 'cuir', accent, { bord: 0.03, coin: 0.08, n: 4, dos: true });
    a.coussin(-0.16, 0.16, hS + 0.08, hS + 0.25, z - 0.08, z + 0.01, 'z', 'cuir', accent, { bord: 0.03, coin: 0.08, n: 4, dos: true });
  });
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.035);
    a.boite(x - 0.014, x + 0.014, hS - 0.06, hS + 0.19, -0.02, 0.05, 'noir', noir, { r: 0.006 });
    a.boite(x - 0.034, x + 0.034, hS + 0.19, hS + 0.215, -0.14, 0.13, 'noir', TEINTES.anthracite, { r: [0.02, 0.01, 0.02], seg: 2 });
  }
};

/** LE BANC DE TABLE : un plateau épais, deux piètements de métal en trapèze. */
const bancTable: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = c.teinte ? (['laque', c.teinte] as Peau) : boisDe(c, 'naturel');
  const [mm, metal] = metalDe(c, 'noir');
  a.boite(-W / 2, W / 2, H - 0.045, H, -D / 2, D / 2, bm, bois, { r: 0.006 });
  const e = 0.012;
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.16);
    const pts: P2[] = [[-D / 2 + 0.02, H - 0.045], [-D / 2 + 0.06, 0.012], [D / 2 - 0.06, 0.012], [D / 2 - 0.02, H - 0.045]];
    for (let k = 0; k < 3; k++) a.tube([x, pts[k][1], pts[k][0]], [x, pts[k + 1][1], pts[k + 1][0]], e, e, mm, metal, { seg: 4, bouts: 'deux' });
  }
};

/** Par la clé exacte du catalogue, en minuscules. */
export const MODELES_ASSISES: Record<string, Fabrique | undefined> = {
  canapecourbe: canapeCourbe,
  canapescandinave: canapeScandinave,
  canapemodulable: canapeModulable,
  canapepanoramique: canapePanoramique,
  canapecannele: canapeCannele,
  banquettelit: banquetteLit,
  fauteuilscandinave: canapeScandinave,
  fauteuilcannele: canapeCannele,
  fauteuilcoque: fauteuilCoque,
  fauteuiloreilles: fauteuilOreilles,
  fauteuilbascule: fauteuilBascule,
  fauteuilsuspendu: fauteuilSuspendu,
  fauteuiljeu: fauteuilJeu,
  chaisecoque: chaiseCoque,
  chaisecannee: chaiseCannee,
  chaisemetal: chaiseMetal,
  chaisebarreaux: chaiseBarreaux,
  chaisehoussee: chaiseHoussee,
  chaiseluge: chaiseLuge,
  chaisepliante: chaisePliante,
  tabouretdossier: tabouretDossier,
  tabouretmetal: tabouretMetal,
  banctable: bancTable,
};
