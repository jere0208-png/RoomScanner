/**
 * LES PETITS OBJETS QU'ON POSE SUR UN MEUBLE (voir `posesSurMeubles`).
 *
 * Ce qui fait qu'un plateau vit : des livres, des fleurs, la machine à café.
 * Tels qu'on les achète aujourd'hui, aux teintes qui servent déjà ailleurs :
 * un objet posé n'ajoute presque aucun appel de dessin à la pièce.
 */
import { composer, deplacer, tourner, type Atelier, type Matiere } from './modeles3d';
import { jonc, type Fabrique, type V3 } from './formes3d';
import { couronne } from './feuillages3d';
import { ENCRE, TEINTES, tonDe } from './teintes';

const ROUGE = '#B4483C';
const JAUNE = '#E0B95A';
const GRANNY = '#B9BE7C';
const TIGE = TEINTES.vert[0];
const LUEUR = '#FFF2D6';

/** Tourner d'un angle autour de la verticale, sur place. */
const autour = (x: number, z: number, angle: number) => composer(deplacer(x, 0, z), tourner('y', angle));

/** TROIS LIVRES EN PILE, de biais l'un sur l'autre, et un petit dessus. */
const livresPoses: Fabrique = (a, { W, D, H }, c) => {
  const teintes = [c.teinte ?? TEINTES.livres[2], TEINTES.livres[0], TEINTES.livres[4]];
  const e = H / 3;
  [[1, 0], [0.9, 0.1], [0.74, -0.14]].forEach(([k, angle], n) => {
    const t = Math.abs(Math.sin(angle));
    const [w, d] = [(W - D * t) * k, (D - W * t * 0.9) * k];
    const [y0, y1] = [n * e, (n + 1) * e];
    const plat = 0.0035;
    a.avec(autour(0, 0, angle), () => {
      // La tranche du papier, en retrait entre ses deux plats ; le dos de la couverture devant.
      a.boite(-w / 2 + 0.006, w / 2 - 0.006, y0 + plat, y1 - plat, -d / 2 + 0.004, d / 2 - 0.006, 'papier', TEINTES.linge, { sans: ['bas', 'haut'] });
      for (const y of [y0, y1 - plat]) a.boite(-w / 2, w / 2, y, y + plat, -d / 2, d / 2, 'papier', teintes[n]);
      a.boite(-w / 2, w / 2, y0, y1, -d / 2, -d / 2 + 0.004, 'papier', teintes[n], { r: [0, 0.006, 0.0038], seg: 2 });
      // Le titre, au dos.
      a.boite(-w * 0.26, w * 0.2, y0 + e * 0.42, y0 + e * 0.58, -d / 2 - 0.0006, -d / 2, 'papier', n === 1 ? ENCRE.terre : TEINTES.livres[0], { sans: ['arriere', 'bas', 'haut', 'gauche', 'droite'] });
    });
  });
};

/** LE VASE DE FLEURS : un vase de verre teinté ou de grès, des tulipes et leurs feuilles. */
const vaseFleurs: Fabrique = (a, { W, D, H }, c) => {
  const R = Math.min(W, D) / 2;
  const hv = H * 0.46;
  const rv = R * 0.46;
  a.tour([[0, 0], [rv * 0.74, 0, true], [rv * 0.93, hv * 0.16], [rv, hv * 0.34], [rv * 0.97, hv * 0.52], [rv * 0.84, hv * 0.7], [rv * 0.64, hv * 0.85], [rv * 0.56, hv * 0.94], [rv * 0.64, hv, true], [rv * 0.54, hv, true], [rv * 0.46, hv * 0.9]], 0, 0, 'ceramique', c.teinte ?? TEINTES.ceramique, { seg: 22 });
  const petale = [TEINTES.terreCuite, TEINTES.linge, tonDe(TEINTES.terreCuite, 1.2)];
  const n = 9;
  for (let k = 0; k < n; k++) {
    const t = k * 2.4 + 0.2;
    const e = k === 0 ? 0.1 : 0.5 + 0.5 * ((k * 0.38) % 1);
    const rf = Math.min(0.021, R * 0.17);
    const ray = (R - rf - 0.004) * e;
    const haut = H - 0.046 - e * H * 0.13 - (k % 3) * 0.012;
    const q: V3 = [Math.cos(t) * ray, haut, Math.sin(t) * ray];
    jonc(a, [[Math.cos(t) * rv * 0.2, hv * 0.9, Math.sin(t) * rv * 0.2], [q[0] * 0.45, hv + (haut - hv) * 0.55, q[2] * 0.45], q], 0.0028, 'feuillage', TIGE, { seg: 4 });
    // Un bouton de tulipe : un œuf, ouvert en haut.
    a.tour([[0, haut - 0.004], [rf * 0.72, haut + 0.004], [rf, haut + 0.018], [rf * 0.86, haut + 0.034], [rf * 0.55, haut + 0.044, true], [0, haut + 0.026]], q[0], q[2], k % 3 === 1 ? 'linge' : 'laque', petale[k % 3], { seg: 7 });
  }
  for (let k = 0; k < 7; k++) {
    const t = k * 2.4 + 1.3;
    const long = Math.min(0.16, R * 0.95);
    a.feuille([Math.cos(t) * rv * 0.4, hv * 0.95, Math.sin(t) * rv * 0.4], [Math.cos(t) * 0.62, 0.9, Math.sin(t) * 0.62], [0, 1, 0], long, 0.032, TEINTES.vert[k % 3]);
  }
};

/** LA PETITE PLANTE : un pot, des feuilles qui retombent. */
const petitePlante: Fabrique = (a, { W, D, H }, c) => {
  const R = Math.min(W, D) / 2;
  const rp = R * 0.56;
  const hp = H * 0.38;
  a.tour([[0, 0], [rp * 0.76, 0, true], [rp, hp, true], [rp - 0.006, hp, true], [rp - 0.01, hp * 0.9]], 0, 0, 'ceramique', c.teinte ?? TEINTES.argile, { seg: 22 });
  a.tour([[rp - 0.008, hp * 0.9], [0, hp * 0.94]], 0, 0, 'terre', TEINTES.terreau, { seg: 14 });
  // Une touffe ronde, serrée, qui déborde du pot : vingt losanges en éventail faisaient un artichaut.
  couronne(a, c, { W, D, H }, { centre: [0, (hp + H) / 2 - 0.006, 0], rayons: [R - 0.003, (H - hp) / 2 + 0.004, R - 0.003], feuilles: 84, long: Math.min(0.085, R * 0.8), large: 0.5, couleur: TEINTES.vert[0], port: 0.9, bosses: 0.2, coeur: 0.62 });
};

/** Un fruit : une boule un peu aplatie, sa queue. */
function fruit(a: Atelier, [x, y, z]: V3, r: number, teinte: string, mat: Matiere = 'laque') {
  const profil = Array.from({ length: 7 }, (_, k): [number, number] => {
    const t = (k / 6) * Math.PI;
    return [Math.sin(t) * r, y - Math.cos(t) * r * 0.92 - (k === 6 ? r * 0.14 : 0)];
  });
  a.tour(profil, x, z, mat, teinte, { seg: 10 });
  a.tube([x, y + r * 0.74, z], [x + 0.003, y + r * 1.1, z], 0.0016, 0.0014, 'bois', TEINTES.noyer, { seg: 4 });
}

/** LA CORBEILLE DE FRUITS : une coupe de bois, des pommes, des poires, deux bananes. */
const corbeilleFruits: Fabrique = (a, { W, D, H }, c) => {
  const R = Math.min(W, D) / 2;
  const hc = H * 0.5;
  a.tour([[0, 0], [R * 0.44, 0, true], [R * 0.5, 0.008], [R * 0.84, hc * 0.5], [R, hc, true], [R * 0.95, hc, true], [R * 0.78, hc * 0.54], [R * 0.4, 0.016], [0, 0.014]], 0, 0, 'bois', c.teinte ?? TEINTES.noyer, { seg: 26 });
  const r = Math.min(0.038, R * 0.26);
  const pas = R * 0.46;
  const teintes = [ROUGE, GRANNY, JAUNE, tonDe(ROUGE, 0.82), tonDe(GRANNY, 0.9)];
  for (let k = 0; k < 5; k++) fruit(a, [Math.cos(k * 1.257 + 0.3) * pas, hc * 0.5 + r * 0.9, Math.sin(k * 1.257 + 0.3) * pas], r, teintes[k], k % 3 === 1 ? 'feuillage' : 'laque');
  fruit(a, [R * 0.05, Math.min(H - r * 1.15, hc * 0.5 + r * 2.4), R * 0.12], r, ROUGE);
  // Deux bananes, couchées devant, côte à côte : effilées aux deux bouts.
  const gros = [0.0045, 0.0105, 0.0145, 0.0155, 0.0145, 0.0105, 0.0055];
  for (const k of [0, 1]) {
    const arc = gros.map((_, i): V3 => {
      const t = -1 + i / 3;
      return [t * R * 0.5 + k * 0.006, Math.min(H - 0.02, hc * 0.5 + r * 1.75) + (1 - t * t) * 0.012 - k * 0.006, -R * 0.3 - k * 0.028 - (1 - t * t) * 0.018];
    });
    for (let i = 0; i + 1 < arc.length; i++) a.tube(arc[i].map((v, q) => v - (arc[i + 1][q] - v) * 0.12) as V3, arc[i + 1], gros[i], gros[i + 1], 'laque', k ? tonDe(JAUNE, 0.93) : JAUNE, { seg: 8, bouts: i === 0 ? 'bas' : i === 5 ? 'haut' : 'aucun' });
  }
};

/** LA MACHINE À CAFÉ à grains : sa façade, son bec, sa tasse, son bac à grains. */
const machineCafe: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.noir;
  const mat = c.teinte ? 'laque' : 'noir';
  const zF = -D / 2;
  const creux = zF + D * 0.34;
  // Le socle et sa grille, le fût derrière, la tête qui avance au-dessus de la tasse.
  a.boite(-W / 2, W / 2, 0, H * 0.13, zF, D / 2, mat, corps, { r: 0.01, seg: 2 });
  a.boite(-W / 2 + 0.014, W / 2 - 0.014, H * 0.13, H * 0.14, zF + 0.012, creux - 0.004, 'inox', TEINTES.inox, { r: 0.004 });
  for (let k = 0; k < 5; k++) a.boite(-W / 2 + 0.022, W / 2 - 0.022, H * 0.14, H * 0.143, zF + 0.022 + k * 0.02, zF + 0.028 + k * 0.02, mat, corps, { sans: ['bas'] });
  a.boite(-W / 2, W / 2, H * 0.13, H * 0.92, creux, D / 2, mat, corps, { r: 0.01, seg: 2, sans: ['bas'] });
  a.boite(-W / 2, W / 2, H * 0.58, H * 0.92, zF + 0.012, creux + 0.03, mat, corps, { r: 0.012, seg: 2 });
  // Le bandeau d'inox et son écran tactile.
  a.boite(-W / 2 + 0.006, W / 2 - 0.006, H * 0.66, H * 0.86, zF + 0.008, zF + 0.013, 'inox', TEINTES.inoxBrosse, { r: 0.003, sans: ['arriere'] });
  a.verreSombre(-W * 0.3, W * 0.3, H * 0.7, H * 0.82, zF + 0.0074, TEINTES.ecran);
  for (const x of [-0.18, 0, 0.18]) a.boite(x * W - 0.005, x * W + 0.005, H * 0.748, H * 0.772, zF + 0.0062, zF + 0.0072, 'papier', TEINTES.linge, { sans: ['arriere'] });
  // Le bec double.
  a.boite(-0.024, 0.024, H * 0.46, H * 0.6, zF + 0.05, zF + 0.084, 'inox', TEINTES.inox, { r: 0.006, seg: 2 });
  for (const s of [-1, 1]) a.tube([s * 0.013, H * 0.47, zF + 0.064], [s * 0.013, H * 0.42, zF + 0.064], 0.005, 0.004, mat, corps, { seg: 8 });
  // La tasse, sous le bec.
  a.tour([[0, H * 0.143], [0.021, H * 0.143, true], [0.031, H * 0.3, true], [0.028, H * 0.3, true], [0.024, H * 0.27]], 0, zF + 0.064, 'ceramique', TEINTES.ceramique, { seg: 16 });
  a.tour([[0.0262, H * 0.275], [0, H * 0.276]], 0, zF + 0.064, 'terre', TEINTES.terreau, { seg: 14 });
  // Le bac à grains, fumé, sur le dessus.
  a.boite(-W * 0.36, W * 0.36, H * 0.92, H, D * 0.02, D / 2 - 0.03, 'ecran', TEINTES.hublot, { r: 0.008, seg: 2, sans: ['bas'] });
};

/** LA BOUILLOIRE : un corps d'inox, son socle, son bec, sa poignée. */
const bouilloire: Fabrique = (a, { W, D, H }, c) => {
  const R = D / 2;
  const x0 = -W / 2 + R + 0.016;
  const [mat, corps] = c.teinte ? (['laque', c.teinte] as const) : (['inox', TEINTES.inoxBrosse] as const);
  a.tour([[0, 0], [R * 0.98, 0, true], [R, 0.014], [R * 0.9, 0.022, true], [0, 0.022]], x0, 0, 'noir', TEINTES.noir, { seg: 26 });
  a.tour([[R * 0.9, 0.022, true], [R * 0.94, H * 0.16], [R * 0.84, H * 0.6], [R * 0.68, H * 0.88], [R * 0.64, H * 0.9, true], [R * 0.6, H * 0.94], [R * 0.16, H * 0.96, true]], x0, 0, mat, corps, { seg: 26 });
  // Le couvercle et son bouton.
  a.tour([[R * 0.6, H * 0.935], [R * 0.5, H * 0.962], [0, H * 0.968]], x0, 0, 'noir', TEINTES.noir, { seg: 20 });
  a.tour([[0.008, H * 0.96], [0.013, H * 0.985], [0.009, H], [0, H]], x0, 0, 'noir', TEINTES.noir, { seg: 12 });
  // Le bec, qui s'affine.
  a.tube([x0 - R * 0.6, H * 0.74, 0], [-W / 2 + 0.006, H * 0.885, 0], 0.021, 0.0095, mat, corps, { seg: 12, bouts: 'haut' });
  // La poignée, à droite.
  const xp = W / 2 - 0.011;
  jonc(a, [[x0 + R * 0.62, H * 0.86, 0], [xp - 0.022, H * 0.87, 0], [xp - 0.007, H * 0.84, 0], [xp, H * 0.77, 0], [xp, H * 0.4, 0], [xp - 0.006, H * 0.31, 0], [xp - 0.02, H * 0.265, 0], [x0 + R * 0.86, H * 0.25, 0]], 0.0105, 'noir', TEINTES.noir, { seg: 8 });
};

/** LE GRILLE-PAIN : deux fentes, son levier, son bouton ; une tranche qui dépasse. */
const grillePain: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = c.teinte ? (['laque', c.teinte] as const) : (['laque', TEINTES.sauge] as const);
  const haut = H * 0.9;
  a.boite(-W / 2 + 0.01, W / 2 - 0.014, 0, 0.016, -D / 2 + 0.008, D / 2 - 0.008, 'noir', TEINTES.noir, { sans: ['bas'] });
  a.boite(-W / 2, W / 2 - 0.012, 0.012, haut, -D / 2, D / 2, mat, corps, { r: [0.02, 0.03, 0.034], seg: 3 });
  // La platine d'inox et ses deux fentes noires.
  a.boite(-W * 0.38, W * 0.34, haut, haut + 0.002, -D * 0.33, D * 0.33, 'inox', TEINTES.inoxBrosse, { sans: ['bas'] });
  for (const s of [-1, 1]) a.boite(-W * 0.34, W * 0.3, haut + 0.002, haut + 0.0032, s * D * 0.17 - 0.014, s * D * 0.17 + 0.014, 'noir', TEINTES.noir, { sans: ['bas'] });
  // Une tranche dorée, à demi sortie.
  a.boite(-W * 0.28, W * 0.2, haut - 0.01, H, -D * 0.17 - 0.007, -D * 0.17 + 0.007, 'papier', TEINTES.livres[3], { r: [0.014, 0.014, 0.003], seg: 2, sans: ['bas'] });
  // Le levier et le thermostat, au bout.
  a.boite(W / 2 - 0.0135, W / 2 - 0.011, H * 0.3, H * 0.74, -0.005, 0.005, 'noir', TEINTES.noir, { sans: ['gauche'] });
  a.boite(W / 2 - 0.012, W / 2, H * 0.62, H * 0.7, -0.02, 0.02, 'noir', TEINTES.noir, { r: 0.004 });
  a.tube([W / 2 - 0.013, H * 0.24, -D * 0.22], [W / 2 - 0.002, H * 0.24, -D * 0.22], 0.012, 0.011, 'inox', TEINTES.inoxBrosse, { seg: 14 });
};

/** TROIS BOUGIES sur leur plateau : de la cire, une flamme chacune. */
const bougies: Fabrique = (a, { W, D, H }, c) => {
  const cire = c.teinte ?? TEINTES.linge;
  a.boite(-W / 2, W / 2, 0, 0.012, -D / 2, D / 2, 'bois', TEINTES.noyer, { r: [0.03, 0.004, 0.03], seg: 3, sans: ['bas'] });
  const r = Math.min(0.033, W * 0.14, D * 0.34);
  [[-0.3, 1, 0.08], [0.02, 0.62, -0.1], [0.32, 0.78, 0.06]].forEach(([x, k, z]) => {
    const y = 0.012 + (H - 0.03 - 0.012) * k;
    const [cx, cz] = [x * W, z * D];
    a.tour([[r, 0.012], [r, y - 0.005], [r * 0.9, y, true], [r * 0.72, y - 0.006], [0, y - 0.007]], cx, cz, 'linge', cire, { seg: 18 });
    a.tube([cx, y - 0.007, cz], [cx, y + 0.006, cz], 0.0012, 0.001, 'noir', TEINTES.noir, { seg: 4 });
    a.tour([[0, y + 0.003], [0.0045, y + 0.011], [0.003, y + 0.02], [0, y + 0.03]], cx, cz, 'lumiere', LUEUR, { seg: 8 });
  });
};

/** LE CADRE À POSER : sa baguette, son passe-partout, une photo de bord de mer, sa béquille. */
const cadrePose: Fabrique = (a, { W, D, H }, c) => {
  const pente = Math.atan2(D * 0.5, H);
  const h = H / Math.cos(pente) - 0.016 * Math.tan(pente) - 0.002;
  a.avec(composer(deplacer(0, 0.0035, -D / 2 + 0.002), tourner('x', pente)), () => {
    const z = 0.016;
    const b = 0.014;
    const bois = c.teinte ?? TEINTES.chene;
    for (const [x0, x1, y0, y1] of [[-W / 2, W / 2, 0, b], [-W / 2, W / 2, h - b, h], [-W / 2, -W / 2 + b, b, h - b], [W / 2 - b, W / 2, b, h - b]]) a.boite(x0, x1, y0, y1, 0, z, 'bois', bois, { r: 0.0012, seg: 1 });
    a.boite(-W / 2 + b, W / 2 - b, b, h - b, 0.006, 0.014, 'papier', TEINTES.linge);
    const m = Math.min(0.026, W * 0.16);
    const [x, y0, y1] = [W / 2 - b - m, b + m, h - b - m];
    const pan = (ya: number, yb: number, teinte: string, e: number) => a.polygone([[-x, ya, 0.0058 - e], [x, ya, 0.0058 - e], [x, yb, 0.0058 - e], [-x, yb, 0.0058 - e]], [0, 0, -1], 'papier', teinte);
    const de = (k: number) => y0 + (y1 - y0) * k;
    pan(y0, de(0.3), TEINTES.livres[3], 0);
    pan(de(0.3), de(0.56), TEINTES.livres[2], 0);
    pan(de(0.56), y1, ENCRE.papier, 0);
    // Le soleil, bas sur l'eau.
    const s = Math.min(x * 0.32, (y1 - y0) * 0.16);
    a.polygone(Array.from({ length: 14 }, (_, k): V3 => [x * 0.3 + Math.cos((k / 14) * Math.PI * 2) * s, de(0.72) + Math.sin((k / 14) * Math.PI * 2) * s, 0.0052]), [0, 0, -1], 'papier', TEINTES.livres[4]);
  });
  // La béquille, derrière.
  a.polygone([[-0.02, 0, D / 2], [0.02, 0, D / 2], [0.014, H * 0.68, -D / 2 + D * 0.34 + 0.023], [-0.014, H * 0.68, -D / 2 + D * 0.34 + 0.023]], [0, 0.3, 1], 'noir', TEINTES.anthracite);
  a.polygone([[-0.02, 0, D / 2 - 0.002], [0.02, 0, D / 2 - 0.002], [0.014, H * 0.68, -D / 2 + D * 0.34 + 0.021], [-0.014, H * 0.68, -D / 2 + D * 0.34 + 0.021]], [0, -0.3, -1], 'noir', TEINTES.anthracite);
};

/** L'ENCEINTE CONNECTÉE : un galet de tissu, son dessus tactile. */
const enceinte: Fabrique = (a, { W, D, H }, c) => {
  const R = Math.min(W, D) / 2;
  const tissu = c.teinte ?? TEINTES.laineGrise;
  a.tour([[0, 0], [R * 0.84, 0, true], [R * 0.9, 0.008], [0, 0.009]], 0, 0, 'noir', TEINTES.anthracite, { seg: 26 });
  a.tour([[R * 0.9, 0.007], [R, H * 0.2], [R, H * 0.78], [R * 0.93, H * 0.94], [R * 0.84, H * 0.985, true]], 0, 0, 'tissu', tissu, { seg: 32 });
  // La maille : de fins joncs, à peine plus sombres.
  for (let k = 1; k < 7; k++) {
    const y = H * (0.2 + k * 0.083);
    a.tour([[R + 0.0001, y - 0.001], [R + 0.0001, y + 0.001]], 0, 0, 'tissu', tonDe(tissu, 0.78), { seg: 32 });
  }
  a.tour([[R * 0.84, H * 0.985, true], [R * 0.8, H], [0, H]], 0, 0, 'noir', TEINTES.noir, { seg: 26 });
  for (const s of [-1, 1]) a.boite(s * R * 0.4 - 0.007, s * R * 0.4 + 0.007, H, H + 0.0004, -0.0012, 0.0012, 'papier', TEINTES.linge, { sans: ['bas'] });
};

/** L'ORDINATEUR PORTABLE, ouvert : son clavier, son pavé, son écran. */
const ordinateur: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = c.teinte ? (['laque', c.teinte] as const) : (['inox', TEINTES.inoxBrosse] as const);
  const ouvre = 0.3;
  const long = (H - 0.016) / Math.cos(ouvre);
  const fond = D - Math.sin(ouvre) * long - 0.006;
  const [z0, z1] = [-D / 2, -D / 2 + fond];
  a.boite(-W / 2, W / 2, 0, 0.014, z0, z1, mat, corps, { r: [0.01, 0.004, 0.01], seg: 2 });
  a.boite(-W * 0.43, W * 0.43, 0.014, 0.0146, z0 + fond * 0.42, z1 - fond * 0.1, 'noir', TEINTES.noir, { sans: ['bas'] });
  // Les touches, par rangées : de loin, c'est le rythme qu'on lit.
  for (let r = 0; r < 4; r++) for (let k = 0; k < 11; k++) {
    const [w, d] = [(W * 0.84) / 11, (fond * 0.45) / 4];
    a.boite(-W * 0.42 + k * w + 0.0014, -W * 0.42 + (k + 1) * w - 0.0014, 0.0146, 0.016, z0 + fond * 0.435 + r * d + 0.0014, z0 + fond * 0.435 + (r + 1) * d - 0.0014, 'noir', TEINTES.anthracite, { sans: ['bas', 'arriere', 'gauche', 'droite'] });
  }
  a.boite(-W * 0.17, W * 0.17, 0.014, 0.0144, z0 + fond * 0.06, z0 + fond * 0.36, mat, tonDe(corps, 0.9), { sans: ['bas'] });
  // L'écran, penché vers l'arrière.
  a.avec(composer(deplacer(0, 0.012, z1 - 0.004), tourner('x', ouvre)), () => {
    a.boite(-W / 2, W / 2, 0, long, 0, 0.006, mat, corps, { r: [0.01, 0.01, 0.002], seg: 2 });
    a.boite(-W / 2 + 0.004, W / 2 - 0.004, 0.008, long - 0.004, -0.001, 0, 'noir', TEINTES.noir, { sans: ['arriere'] });
    a.verreSombre(-W / 2 + 0.01, W / 2 - 0.01, 0.018, long - 0.011, -0.0016, TEINTES.ecran);
  });
};

/** TROIS SERVIETTES PLIÉES : le rond du pli devant, leurs deux épaisseurs. */
const serviettes: Fabrique = (a, { W, D, H }, c) => {
  const teintes = [c.teinte ?? TEINTES.sauge, TEINTES.linge, c.teinte ?? TEINTES.sauge];
  const e = H / 3;
  // Le liteau : la bande tissée, près du pli, qui dit une serviette de bain.
  a.boite(-W / 2 + 0.022, W / 2 - 0.022, H - 0.0008, H + 0.0006, -D * 0.2, -D * 0.12, 'linge', tonDe(teintes[2], 0.84), { sans: ['bas'] });
  for (let k = 0; k < 3; k++) {
    const r = (2 - k) * 0.005;
    const y = k * e;
    const [x, z] = [W / 2 - 0.01 + r, D / 2];
    for (const s of [0, 1]) a.boite(-x, x, y + s * e * 0.5, y + (s + 1) * e * 0.5 - 0.0005, -z + 0.004 + (2 - r) * 0.001, z, 'linge', s ? teintes[k] : tonDe(teintes[k], 0.95), { r: [0.006, e * 0.24, e * 0.24], seg: 2, sans: ['avant'] });
    // Le pli, qui enveloppe les deux.
    a.boite(-x, x, y + 0.0005, y + e - 0.001, -z, -z + 0.03, 'linge', teintes[k], { r: [0.006, e * 0.48, 0.015], seg: 3, sans: ['arriere'] });
  }
};

export const MODELES_POSES: Record<string, Fabrique | undefined> = {
  livresposes: livresPoses,
  vasefleurs: vaseFleurs,
  petiteplante: petitePlante,
  corbeillefruits: corbeilleFruits,
  machinecafe: machineCafe,
  bouilloire,
  grillepain: grillePain,
  bougies,
  cadrepose: cadrePose,
  enceinte,
  ordinateur,
  serviettes,
};
