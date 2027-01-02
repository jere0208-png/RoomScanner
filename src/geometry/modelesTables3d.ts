/**
 * LES LITS, LES TABLES, LES BUREAUX — des piètements et des têtes de lit qui
 * changent la pièce. La couleur, le bois, le plateau et le linge se choisissent
 * à part (`matieresAuChoix`).
 */
import { teteChoisie, teteDeLit } from './modelesFinitions3d';
import { TEINTES, literie, deplacer, tiroirs, bouton, type Atelier, type Commande, type Gabarit,
  TRANCHE,
  vitre,
} from './modeles3d';
import { tonDe } from './teintes';
import { boisDe, cannele, cintre, galet, housseDe, jonc, metalDe, plateauDe, plateauLibre, type Fabrique, type Peau, type V3 } from './formes3d';

// ------------------------------------------------------------------ les lits

/** Le bois du meuble, ou sa couleur s'il est peint. */
const boisOuLaque = (c: Commande, defaut: string): Peau => (c.teinte ? ['laque', c.teinte] : boisDe(c, defaut));

/** Le lit fait, posé DANS un cadre qui se voit : `marge` sur les côtés, `pied` au bout. */
function lingeDansLeCadre(a: Atelier, { W, D, H }: Gabarit, c: Commande, o: { zT: number; hCadre: number; dessus: number; marge: number; pied: number; bas?: number }) {
  a.avec(deplacer(0, 0, o.pied / 2), () =>
    literie(a, { W: W - 2 * o.marge, D: D - o.pied, H }, c, { zT: o.zT - o.pied / 2, hCadre: o.hCadre, dessusMatelas: o.dessus - 0.045, dessusCouette: o.dessus, tete: true, bas: o.bas ?? o.hCadre - 0.012 }),
  );
}

/** LE LIT DE BOIS : quatre pieds fuselés, des longerons, une tête à claire-voie. */
const litBois: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = boisOuLaque(c, 'naturel');
  const e = 0.05;
  const hC = 0.32;
  const zT = D / 2 - 0.045;
  const tete = teteChoisie(c);
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - e / 2);
    a.boite(x - e / 2, x + e / 2, 0, tete ? hC : H, zT, D / 2, bm, bois, { r: [0.012, 0.014, 0.012], seg: 2, sans: ['bas'] });
    a.tube([x, 0, -D / 2 + 0.035], [x, hC - 0.13, -D / 2 + 0.04], 0.018, 0.026, bm, bois, { seg: 10, bouts: 'aucun' });
    a.boite(s < 0 ? -W / 2 : W / 2 - 0.026, s < 0 ? -W / 2 + 0.026 : W / 2, hC - 0.13, hC, -D / 2, zT, bm, bois, { r: 0.006 });
  }
  a.boite(-W / 2 + 0.002, W / 2 - 0.002, hC - 0.129, hC - 0.001, -D / 2 + 0.001, -D / 2 + 0.026, bm, bois, { r: 0.006 });
  const y0 = hC - 0.02;
  if (tete) teteDeLit(a, [W, hC, H, zT, D / 2], tete, c);
  const n = tete ? 0 : Math.max(3, Math.round((H - y0) / 0.15));
  for (let k = 0; k < n; k++) {
    const y = y0 + ((k + 0.5) * (H - 0.02 - y0)) / n;
    a.boite(-W / 2 + e, W / 2 - e, y - 0.042, y + 0.042, zT + 0.012, zT + 0.032, bm, bois, { r: 0.006 });
  }
  lingeDansLeCadre(a, { W, D, H }, c, { zT: zT + 0.005, hCadre: hC - 0.03, dessus: 0.54, marge: 0.03, pied: 0.032 });
};

/** LE BALDAQUIN : quatre montants, un cadre en haut, une tête pleine. */
const litBaldaquin: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = boisOuLaque(c, 'noir');
  const e = 0.045;
  const hC = 0.33;
  const hT = Math.min(1.02, H * 0.52);
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [-W / 2, -W / 2 + e] : [W / 2 - e, W / 2];
    for (const z of [-D / 2, D / 2 - e]) a.boite(x0, x1, 0, H, z, z + e, bm, bois, { r: 0.005, sans: ['bas'] });
    a.boite(x0 + 0.004, x1 - 0.004, H - e, H - 0.001, -D / 2 + e, D / 2 - e, bm, bois, { sans: ['avant', 'arriere'] });
    a.boite(x0 + 0.008, x1 - 0.008, hC - 0.12, hC, -D / 2 + e, D / 2 - e, bm, bois, { sans: ['avant', 'arriere'] });
  }
  for (const z of [-D / 2, D / 2 - e]) a.boite(-W / 2 + e, W / 2 - e, H - e, H - 0.001, z + 0.004, z + e - 0.004, bm, bois, { sans: ['gauche', 'droite'] });
  a.boite(-W / 2 + e, W / 2 - e, hC - 0.12, hC, -D / 2 + 0.008, -D / 2 + e - 0.008, bm, bois, { sans: ['gauche', 'droite'] });
  // La tête : tendue de tissu, entre les deux montants.
  const [hm, tissu] = housseDe({ ...c, teinte: undefined }, TEINTES.lin);
  const tete = teteChoisie(c);
  if (tete) teteDeLit(a, [W - 2 * e - 0.004, hC - 0.1, hT, D / 2 - e - 0.03, D / 2 - 0.008], tete, c);
  else a.boite(-W / 2 + e + 0.002, W / 2 - e - 0.002, hC - 0.1, hT, D / 2 - e - 0.03, D / 2 - 0.008, hm, tissu, { r: 0.02, seg: 3, sans: ['bas'] });
  lingeDansLeCadre(a, { W, D, H: hT }, c, { zT: D / 2 - e - 0.03, hCadre: hC - 0.03, dessus: 0.56, marge: e + 0.004, pied: e + 0.004 });
};

/** LE LIT CAPITONNÉ : une haute tête à carreaux piqués, deux oreilles, un sommier tapissier jusqu'au sol. */
const litCapitonne: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, '#8F8578', 'velours');
  const ep = 0.1;
  const zT = D / 2 - ep;
  const hC = 0.33;
  a.boite(-W / 2 + 0.048, W / 2 - 0.048, 0.02, hC, -D / 2 + 0.035, zT, mat, tissu, { r: 0.02, seg: 2, sans: ['bas', 'arriere'] });
  const suite = () => literie(a, { W, D, H: Math.min(H, 1.1) }, c, { zT, hCadre: hC, dessusMatelas: 0.555, dessusCouette: 0.6, tete: true, bas: hC - 0.075 });
  const tete = teteChoisie(c);
  if (tete) {
    teteDeLit(a, [W, 0, H, zT, D / 2], tete, c);
    return suite();
  }
  a.boite(-W / 2, W / 2, 0, H, D / 2 - 0.045, D / 2, mat, tissu, { r: [0.03, 0.03, 0.012], seg: 3, sans: ['bas'] });
  const b = 0.055;
  for (const s of [-1, 1]) a.boite(s < 0 ? -W / 2 : W / 2 - b, s < 0 ? -W / 2 + b : W / 2, 0.001, H - 0.001, zT - 0.05, D / 2 - 0.02, mat, tissu, { r: [0.025, 0.03, 0.03], seg: 3, sans: ['bas'] });
  // Les carreaux : chacun bombé, rentré à la couture.
  const [x0, x1, y0, y1] = [-W / 2 + b, W / 2 - b, 0.42, H - 0.02];
  const nx = Math.max(3, Math.round((x1 - x0) / 0.24));
  const ny = Math.max(2, Math.round((y1 - y0) / 0.24));
  const [lx, ly] = [(x1 - x0) / nx, (y1 - y0) / ny];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) a.boite(x0 + i * lx, x0 + (i + 1) * lx, y0 + j * ly, y0 + (j + 1) * ly, zT, D / 2 - 0.04, mat, tissu, { r: [0.032, 0.032, 0.026], seg: 2, sans: ['arriere'] });
  suite();
};

/** LE LIT DE MÉTAL : des tubes, deux dosserets en arceau. */
const litMetal: Fabrique = (a, { W, D, H }, c) => {
  const [mm, metal] = metalDe(c, 'noir');
  const r = 0.014;
  const hC = 0.32;
  const dosseret = (z: number, h: number, bars: number) => {
    const x = W / 2 - r;
    const R = Math.min(0.16, h * 0.3);
    const angle = (s: number) =>
      [0, 1, 2, 3, 4].map((k): V3 => {
        const t = (k / 4) * (Math.PI / 2);
        return [s * (x - R + R * Math.cos(t)), h - r - R + R * Math.sin(t), z];
      });
    jonc(a, [[-x, 0.001, z], ...angle(-1), ...angle(1).reverse(), [x, 0.001, z]], r, mm, metal, { seg: 8 });
    a.tube([-x, hC + 0.02, z], [x, hC + 0.02, z], 0.009, 0.009, mm, metal, { seg: 6, bouts: 'aucun' });
    a.tube([-x, h - 0.16, z], [x, h - 0.16, z], 0.007, 0.007, mm, metal, { seg: 6, bouts: 'aucun' });
    for (let k = 1; k < bars; k++) {
      const u = -x + (2 * x * k) / bars;
      a.tube([u, hC + 0.02, z], [u, h - r, z], 0.006, 0.006, mm, metal, { seg: 5, bouts: 'aucun' });
    }
  };
  const n = Math.max(6, Math.round(W / 0.15));
  const tete = teteChoisie(c);
  const fond = tete ? 0.05 : 2 * r;
  if (tete) teteDeLit(a, [W, 0.002, H, D / 2 - fond, D / 2], tete, c);
  else dosseret(D / 2 - r, H, n);
  dosseret(-D / 2 + r, Math.min(0.72, H * 0.7), n);
  for (const s of [-1, 1]) a.boite(s * (W / 2 - r) - 0.012, s * (W / 2 - r) + 0.012, hC - 0.04, hC, -D / 2 + r, D / 2 - r, mm, metal, { r: 0.004 });
  lingeDansLeCadre(a, { W, D, H }, c, { zT: D / 2 - fond - 0.004, hCadre: hC - 0.01, dessus: 0.56, marge: 0, pied: 2 * r + 0.006, bas: hC - 0.02 });
};

/** LE LIT BAS : une estrade de bois qui déborde du matelas, une tête en longue planche. */
const litPlateforme: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = boisOuLaque(c, 'chene');
  const hC = 0.24;
  const zT = D / 2 - 0.05;
  a.boite(-W / 2 + 0.16, W / 2 - 0.16, 0, hC - 0.07, -D / 2 + 0.2, zT, 'noir', TEINTES.noir, { sans: ['haut', 'bas'] });
  a.boite(-W / 2, W / 2, hC - 0.07, hC, -D / 2, zT, bm, bois, { r: 0.008, seg: 2 });
  const tete = teteChoisie(c);
  if (tete) teteDeLit(a, [W, hC - 0.07, H, zT, D / 2], tete, c);
  else a.boite(-W / 2, W / 2, hC - 0.07, H, zT, D / 2, bm, bois, { r: 0.008, seg: 2 });
  // Les coussins de tête, glissés sur la planche : on s'y adosse.
  const [hm, tissu] = housseDe({ ...c, teinte: undefined }, TEINTES.lin);
  const n = W > 1.3 ? 2 : 1;
  const l = (W - 0.24) / n;
  if (!tete) for (let k = 0; k < n; k++) a.coussin(-W / 2 + 0.12 + k * l + 0.006, -W / 2 + 0.12 + (k + 1) * l - 0.006, hC + 0.24, H - 0.015, zT - 0.07, zT + 0.012, 'z', hm, tissu, { bord: 0.05, coin: 0.05, n: 5, dos: true });
  lingeDansLeCadre(a, { W, D, H: H - 0.02 }, c, { zT: zT - 0.06, hCadre: hC, dessus: 0.45, marge: 0.1, pied: 0.1, bas: hC + 0.015 });
};

// ---------------------------------------------------------------- les tables

const estUnBureau = (c: Commande) => c.modele.startsWith('bureau');

/** UN PLATEAU DE VERRE TREMPÉ SE VEND EN DIX MILLIMÈTRES (m) : à l'épaisseur d'un plateau de bois, c'était un bloc de glace. */
export const VERRE_DE_TABLE = 0.01;
/** L'épaisseur d'un plateau selon sa matière : le piètement monte jusqu'à lui. */
const epaisseur = ([mat]: Peau, ep: number) => (mat === 'verre' ? VERRE_DE_TABLE : ep);

/** Un plateau rectangulaire, arêtes douces ; en verre, il laisse voir le piètement. */
function plateau(a: Atelier, W: number, D: number, y0: number, y1: number, [mat, couleur]: Peau, r = 0.005) {
  if (mat === 'verre') return vitre(a, [-W / 2, W / 2, y0, y1, -D / 2, D / 2], ['gauche', 'droite', 'avant', 'arriere'], 0.004);
  a.boite(-W / 2, W / 2, y0, y1, -D / 2, D / 2, mat, couleur, { r, seg: 1 });
}

/** Une barre à section carrée, de `p` à `q`, son axe incliné : les pieds de tréteau, les croisillons. */
function barre(a: Atelier, p: V3, q: V3, ex: number, ez: number, [mat, couleur]: Peau) {
  const bout = ([x, y, z]: V3): V3[] => [[x - ex, y, z - ez], [x + ex, y, z - ez], [x + ex, y, z + ez], [x - ex, y, z + ez]];
  a.bloc([...bout(p), ...bout(q)], mat, couleur);
}

/** LES TRÉTEAUX : deux chevalets de bois, un plateau posé. */
const tableTreteaux: Fabrique = (a, { W, D, H }, c) => {
  const dessus = plateauDe(c, estUnBureau(c) ? 'blanc' : 'chene');
  const ep = epaisseur(dessus, 0.03);
  plateau(a, W, D, H - ep, H, dessus);
  const peau = boisDe(c, 'chene');
  const y = H - ep;
  for (const s of [-1, 1]) {
    const xc = s * (W / 2 - Math.max(0.24, W * 0.16));
    a.boite(xc - 0.022, xc + 0.022, y - 0.06, y, -D / 2 + 0.05, D / 2 - 0.05, peau[0], peau[1], { r: 0.004 });
    for (const q of [-1, 1]) {
      const pied = (t: number, zs: number): V3 => [xc + q * (0.016 + 0.15 * t), (y - 0.03) * (1 - t), zs * (D / 2 - 0.1 + 0.04 * t)];
      for (const zs of [-1, 1]) barre(a, pied(1, zs), pied(0, zs), 0.012, 0.017, peau);
      const [m0, m1] = [pied(0.66, -1), pied(0.66, 1)];
      a.boite(m0[0] - 0.008, m0[0] + 0.008, m0[1] - 0.018, m0[1] + 0.018, m0[2], m1[2], peau[0], peau[1]);
    }
  }
};

/** LES PIEDS CROISÉS : deux X, une traverse. */
const tableCroisee: Fabrique = (a, { W, D, H }, c) => {
  const dessus = plateauDe(c, 'naturel');
  const y = H - epaisseur(dessus, 0.035);
  plateau(a, W, D, y, H, dessus);
  const peau = metalDe(c, 'noir');
  const xc = W / 2 - Math.min(0.3, W * 0.17);
  const zz = D / 2 - 0.07;
  for (const s of [-1, 1]) for (const q of [-1, 1]) barre(a, [s * xc + q * 0.0006, 0, -q * zz], [s * xc + q * 0.0006, y, q * zz], 0.026, 0.045, peau);
  a.boite(-xc, xc, y / 2 - 0.02, y / 2 + 0.02, -0.02, 0.02, peau[0], peau[1]);
};

/** LE PIÈTEMENT DE MÉTAL : deux cadres plats, un plateau épais. */
const tableMetal: Fabrique = (a, { W, D, H }, c) => {
  const bureau = estUnBureau(c);
  const dessus = plateauDe(c, 'naturel');
  const y = H - epaisseur(dessus, bureau ? 0.026 : 0.038);
  plateau(a, W, D, y, H, dessus);
  const [mm, metal] = metalDe(c, 'noir');
  const l = bureau ? 0.04 : 0.07;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -W / 2 + 0.1 : W / 2 - 0.1 - l;
    const [z0, z1] = [-D / 2 + 0.04, D / 2 - 0.04];
    a.boite(x0, x0 + l, 0, 0.02, z0, z1, mm, metal);
    for (const z of [z0, z1 - 0.02]) a.boite(x0 + 0.0004, x0 + l - 0.0004, 0.02, y, z, z + 0.02, mm, metal, { sans: ['haut', 'bas'] });
    a.boite(x0, x0 + l, y - 0.012, y - 0.0005, z0 + 0.02, z1 - 0.02, mm, metal);
  }
};

/** Un plateau rond, ou ovale, au chant adouci. */
function disque(a: Atelier, W: number, D: number, y0: number, y1: number, [mat, couleur]: Peau, seg = 44, biseau = 0.006) {
  const R = W / 2;
  if (mat === 'verre') {
    // Deux disques, et la tranche polie (voir `vitre`).
    a.tour([[0, y0], [R - 0.002, y0, true]], 0, 0, mat, couleur, { seg, sz: D / W });
    a.tour([[R - 0.002, y1, true], [0, y1]], 0, 0, mat, couleur, { seg, sz: D / W });
    a.tour([[R - 0.002, y0], [R, y0 + 0.003], [R, y1 - 0.003], [R - 0.005, y1]], 0, 0, mat, TRANCHE, { seg, sz: D / W });
    return;
  }
  a.tour([[0, y0], [R - biseau * 2, y0, true], [R, y0 + Math.min(biseau * 2, (y1 - y0) * 0.6)], [R, y1 - 0.004], [R - 0.004, y1, true], [0, y1]], 0, 0, mat, couleur, { seg, sz: D / W });
}

/** LE FÛT CANNELÉ : une ronde sur un tambour rainuré. */
const tableCannelee: Fabrique = (a, { W, D, H }, c) => {
  const dessus = plateauDe(c, 'naturel');
  const y = H - epaisseur(dessus, 0.032);
  disque(a, W, D, y, H, dessus);
  const k = H < 0.56 ? 0.36 : 0.24;
  cannele(a, W * k, D * k, 0.02, y, Math.round((Math.PI * 2 * W * k) / 0.042), boisOuLaque(c, 'naturel'));
  a.tour([[W * k * 0.94, 0, true], [W * k * 0.94, 0.02, true]], 0, 0, 'noir', TEINTES.noir, { seg: 28, sz: D / W });
};

/**
 * LES VEINES D'UN MARBRE, tracées sur son dessus : trois coulées de biais, fines, qui se
 * brisent et s'amincissent. `dedans` dit si un point est sur le plateau. Seul un plateau de
 * marbre en a : sans elles, il se lisait comme une laque grise.
 */
function veiner(a: Atelier, c: Commande, [mat, couleur]: Peau, y: number, W: number, D: number, dedans: (x: number, z: number) => boolean) {
  if (mat !== 'pierre') return;
  const g = Math.max(W, D);
  for (let v = 0; v < 4; v++) {
    const ang = 0.55 + (c.hasard() - 0.5) * 0.5;
    const [dx, dz] = [Math.cos(ang), Math.sin(ang)];
    let [x, z] = [-dx * g * 0.62 - dz * g * (v - 1.5) * 0.27, -dz * g * 0.62 + dx * g * (v - 1.5) * 0.27];
    const fin = v % 2 ? 0.0022 : 0.0042;
    let w = fin * (0.4 + 0.6 * c.hasard());
    for (let k = 0; k < 15; k++) {
      const b = (c.hasard() - 0.5) * 1.1;
      const q = g * 0.085;
      const [xx, zz] = [x + (dx - dz * b) * q, z + (dz + dx * b) * q];
      const ww = fin * (0.3 + 0.7 * c.hasard());
      if (dedans(x, z) && dedans(xx, zz)) a.polygone([[x - dz * w, y, z + dx * w], [xx - dz * ww, y, zz + dx * ww], [xx + dz * ww, y, zz - dx * ww], [x + dz * w, y, z - dx * w]], [0, 1, 0], mat, tonDe(couleur, v % 2 ? 0.86 : 0.78));
      [x, z, w] = [xx, zz, ww];
    }
  }
}

/** LE PIED CENTRAL : un plateau de pierre sur un pied laqué qui s'évase. */
const tablePiedCentral: Fabrique = (a, { W, D, H }, c) => {
  const marbre = plateauDe(c, 'marbre');
  const y = H - 0.0012 - epaisseur(marbre, 0.022);
  disque(a, W, D, y, H - 0.0012, marbre, 48, 0.008);
  veiner(a, c, marbre, H - 0.0002, W, D, (x, z) => Math.hypot(x / (W / 2), z / (D / 2)) < 0.96);
  const [m, h] = metalDe(c, 'blanc');
  const R = Math.min(W, D) * 0.27;
  a.tour([[R, 0, true], [R, 0.008], [R * 0.9, 0.018], [R * 0.45, 0.05], [R * 0.2, 0.13], [0.042, H * 0.34], [0.036, H * 0.58], [0.05, H * 0.84], [0.11, y + 0.0012]], 0, 0, m, h, { seg: 28 });
};

/** LES GIGOGNES : deux rondes de hauteurs différentes, l'une sous l'autre. */
const tablesGigognes: Fabrique = (a, { W, D, H }, c) => {
  const [mm, metal] = metalDe(c, 'noir');
  const p = plateauDe(c, 'naturel');
  const une = (x: number, z: number, R: number, h: number, peau: Peau) => {
    a.avec(deplacer(x, 0, z), () => {
      const y = h - epaisseur(peau, 0.02);
      disque(a, 2 * R, 2 * R, y, h, peau, 36, 0.003);
      for (let k = 0; k < 4; k++) {
        const t = Math.PI / 4 + (k * Math.PI) / 2;
        a.tube([Math.cos(t) * (R - 0.03), 0.001, Math.sin(t) * (R - 0.03)], [Math.cos(t) * (R - 0.05), y, Math.sin(t) * (R - 0.05)], 0.008, 0.008, mm, metal, { seg: 6, bouts: 'bas' });
      }
      jonc(a, cintre(0, 0, R - 0.034, R - 0.034, 0, Math.PI * 2, 18).slice(0, -1).map(([u, v]): V3 => [u, 0.05, v]), 0.006, mm, metal, { seg: 5, ferme: true });
    });
  };
  const R1 = Math.min(D / 2, W * 0.34);
  const R2 = Math.min(W * 0.27, D * 0.4);
  une(W / 2 - R1, D / 2 - R1, R1, H, p);
  une(-W / 2 + R2, -D / 2 + R2, R2, H * 0.76, c.teinte || c.dessus ? p : plateauDe({ ...c, attributs: [] }, 'marbre'));
};

/** Un verre aux contours libres : ses deux faces, et sa tranche sombre. */
function vitreLibre(a: Atelier, pts: [number, number][], y0: number, y1: number) {
  const au = (y: number) => pts.map(([x, z]): V3 => [x, y, z]);
  const n = pts.map(([x, z]): V3 => { const l = Math.hypot(x, z) || 1; return [x / l, 0, z / l]; });
  a.polygone(au(y1), [0, 1, 0], 'verre', TEINTES.verre);
  a.polygone(au(y0), [0, -1, 0], 'verre', TEINTES.verre);
  a.bande(au(y0), au(y1), n, n, 'verre', TRANCHE);
}

/** LE GALET : un plateau aux contours libres, trois gros pieds ronds. */
const tableGalet: Fabrique = (a, { W, D, H }, c) => {
  const p = plateauDe(c, 'naturel');
  const y = H - epaisseur(p, 0.045);
  // Un galet de verre : dix millimètres, et sa tranche polie comme celle des autres (voir `vitre`).
  if (p[0] === 'verre') vitreLibre(a, galet(W, D, 32), y, H);
  else plateauLibre(a, galet(W, D, 32), y, H, p, 0.014);
  const pied = p[0] === 'verre' ? boisDe(c, 'naturel') : p;
  for (const [x, z] of [[-0.27, 0.12], [0.24, 0.2], [0.1, -0.24]]) a.tour([[0.05, 0, true], [0.062, H * 0.5], [0.075, y]], x * W, z * D, pied[0], pied[1], { seg: 16 });
};

/** LE TAMBOUR : un cylindre cannelé jusqu'au sol. */
const tableTambour: Fabrique = (a, { W, D, H }, c) => {
  const dessus = plateauDe(c, 'naturel');
  const y = H - epaisseur(dessus, 0.025);
  disque(a, W, D, y, H, dessus, 44, 0.004);
  cannele(a, W / 2 - 0.018, D / 2 - 0.018, 0.025, y, Math.round((Math.PI * W) / 0.04), boisOuLaque(c, 'naturel'));
  a.tour([[W / 2 - 0.05, 0, true], [W / 2 - 0.05, 0.025, true]], 0, 0, 'noir', TEINTES.noir, { seg: 28, sz: D / W });
};

/** LA TABLE DE VERRE : un cadre de bois, une tablette dessous, le verre posé. */
const tableDeVerre: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = boisOuLaque(c, 'noyer');
  const e = 0.045;
  const v = 0.006; // Posé dans son cadre, un verre de six suffit.
  for (const x of [-W / 2, W / 2 - e]) {
    for (const z of [-D / 2, D / 2 - e]) a.boite(x, x + e, 0, H - v, z, z + e, bm, bois, { r: 0.004, sans: ['bas'] });
    a.boite(x + 0.006, x + e - 0.006, H - 0.056, H - v, -D / 2 + e, D / 2 - e, bm, bois, { sans: ['avant', 'arriere'] });
  }
  for (const z of [-D / 2, D / 2 - e]) a.boite(-W / 2 + e, W / 2 - e, H - 0.056, H - v, z + 0.006, z + e - 0.006, bm, bois, { sans: ['gauche', 'droite'] });
  a.boite(-W / 2 + 0.02, W / 2 - 0.02, 0.11, 0.128, -D / 2 + 0.02, D / 2 - 0.02, bm, bois, { r: 0.0036 });
  vitre(a, [-W / 2 + 0.004, W / 2 - 0.004, H - v, H, -D / 2 + 0.004, D / 2 - 0.004], ['gauche', 'droite', 'avant', 'arriere'], 0.004);
  // Trois livres sur la tablette : le verre montre quelque chose.
  let y = 0.128;
  for (const [l, p, h, t] of [[0.28, 0.21, 0.026, TEINTES.linge], [0.26, 0.19, 0.02, TEINTES.terreCuite], [0.22, 0.17, 0.018, TEINTES.ardoiseBleue]] as [number, number, number, string][]) {
    a.boite(-W * 0.2 - l / 2, -W * 0.2 + l / 2, y, y + h, -p / 2, p / 2, 'papier', t, { sans: ['bas'] });
    y += h;
  }
};

/** LE BLOC : un monolithe, en retrait du sol, et son petit frère. */
const tableBloc: Fabrique = (a, { W, D, H }, c) => {
  const p = plateauDe(c, 'marbre');
  const peau: Peau = p[0] === 'verre' ? ['pierre', TEINTES.quartz] : p;
  const l = W * 0.62;
  const bloc = (x0: number, x1: number, z0: number, z1: number, h: number, q: Peau) => {
    a.boite(x0 + 0.03, x1 - 0.03, 0, 0.025, z0 + 0.03, z1 - 0.03, 'noir', TEINTES.noir, { sans: ['haut', 'bas'] });
    a.boite(x0, x1, 0.025, h - 0.0012, z0, z1, q[0], q[1], { r: 0.012, seg: 2 });
    a.avec(deplacer((x0 + x1) / 2, 0, (z0 + z1) / 2), () => veiner(a, c, q, h - 0.0002, x1 - x0, z1 - z0, (x, z) => Math.abs(x) < (x1 - x0) / 2 - 0.014 && Math.abs(z) < (z1 - z0) / 2 - 0.014));
  };
  bloc(W / 2 - l, W / 2, -D / 2 + D * 0.12, D / 2, H, peau);
  bloc(-W / 2, W / 2 - l - 0.012, -D / 2, D / 2 - D * 0.3, H * 0.74, c.teinte || c.dessus ? peau : boisDe(c, 'naturel'));
};

// --------------------------------------------------------------- les bureaux

/** LE BUREAU À TIROIRS : deux tiroirs minces sous le plateau, quatre pieds fuselés. */
const bureauTiroirs: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = boisDe(c, 'naturel');
  const facade = c.teinte ?? TEINTES.laque;
  const [y0, y1] = [H - 0.15, H - 0.022];
  for (const x of [-1, 1]) for (const z of [-1, 1]) a.tube([x * (W / 2 - 0.03), 0.002, z * (D / 2 - 0.035)], [x * (W / 2 - 0.07), y0, z * (D / 2 - 0.08)], 0.012, 0.021, bm, bois, { seg: 10, bouts: 'aucun' });
  a.boite(-W / 2 + 0.012, W / 2 - 0.012, y0, y1, -D / 2 + 0.031, D / 2 - 0.01, bm, bois, { r: 0.004 });
  a.boite(-W / 2, W / 2, y1, H, -D / 2, D / 2, bm, bois, { r: 0.006, seg: 2 });
  const n = W > 0.95 ? 2 : 1;
  const l = (W - 0.07) / n;
  for (let k = 0; k < n; k++) {
    const x0 = -W / 2 + 0.035 + k * l;
    a.boite(x0 + 0.004, x0 + l - 0.004, y0 + 0.014, y1 - 0.008, -D / 2 + 0.021, -D / 2 + 0.032, 'laque', facade, { r: 0.0036 });
    bouton(a, x0 + l / 2, (y0 + y1) / 2, -D / 2 + 0.0225);
  }
};

/** LE BUREAU MURAL : un casier accroché, son abattant ouvert, rien au sol. */
const bureauMural: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = boisOuLaque(c, 'chene');
  const e = 0.018;
  const p = Math.min(0.2, D * 0.4);
  const zA = D / 2 - p;
  const y0 = 0.024;
  a.boite(-W / 2, W / 2, y0, H, D / 2 - 0.008, D / 2, bm, bois);
  for (const x of [-W / 2, W / 2 - e]) a.boite(x, x + e, y0, H, zA, D / 2 - 0.008, bm, bois);
  for (const y of [y0, H - e]) a.boite(-W / 2 + e, W / 2 - e, y, y + e, zA + 0.001, D / 2 - 0.008, bm, bois, { sans: ['gauche', 'droite'] });
  const y2 = y0 + (H - y0) * 0.56;
  a.boite(-W / 2 + e, W / 2 - e, y2, y2 + 0.014, zA + 0.012, D / 2 - 0.008, bm, bois, { sans: ['gauche', 'droite'] });
  a.boite(-W * 0.12, -W * 0.12 + 0.014, y2 + 0.014, H - e, zA + 0.012, D / 2 - 0.008, bm, bois, { sans: ['haut', 'bas'] });
  // L'abattant, et ses deux compas.
  a.boite(-W / 2 + 0.002, W / 2 - 0.002, 0, 0.022, -D / 2, zA + 0.01, bm, bois, { r: 0.004, seg: 2 });
  for (const s of [-1, 1]) a.tube([s * (W / 2 - 0.03), 0.022, -D / 2 + 0.14], [s * (W / 2 - 0.03), y2 - 0.01, zA + 0.02], 0.003, 0.003, 'inox', TEINTES.inox, { seg: 4, bouts: 'aucun' });
  // Ce qu'il range : quelques livres, un pot à crayons.
  let x = -W / 2 + e + 0.02;
  for (const [l, h, t] of [[0.03, 0.15, TEINTES.ardoiseBleue], [0.022, 0.17, TEINTES.linge], [0.035, 0.14, TEINTES.terreCuite], [0.025, 0.16, TEINTES.sauge]] as [number, number, string][]) {
    a.boite(x, x + l, y2 + 0.014, Math.min(H - e - 0.01, y2 + 0.014 + h), zA + 0.04, D / 2 - 0.02, 'papier', t, { sans: ['bas', 'arriere'] });
    x += l + 0.002;
  }
  const [xp, zp] = [W * 0.32, zA + 0.07];
  a.tour([[0.032, y0 + e, true], [0.032, 0.13, true], [0.028, 0.13, true], [0.028, 0.06, true], [0, 0.06]], xp, zp, 'laque', TEINTES.laque, { seg: 14 });
  for (const [dx, dz] of [[0.01, 0.008], [-0.012, 0.004], [0.002, -0.014]]) a.tube([xp + dx * 0.4, 0.07, zp + dz], [xp + dx * 1.6, 0.185, zp + dz * 1.4], 0.0035, 0.0035, 'bois', TEINTES.noyerClair, { seg: 5, bouts: 'haut' });
};

/** LE SECRÉTAIRE : un petit meuble sur pieds, un abattant, un tiroir. */
const secretaire: Fabrique = (a, { W, D, H }, c) => {
  const [bm, bois] = boisDe(c, 'naturel');
  const facade = c.teinte ?? TEINTES.laque;
  const yP = H * 0.5;
  for (const x of [-1, 1]) for (const z of [-1, 1]) a.tube([x * (W / 2 - 0.022), 0.001, z * (D / 2 - 0.022)], [x * (W / 2 - 0.05), yP, z * (D / 2 - 0.05)], 0.011, 0.019, bm, bois, { seg: 10, bouts: 'aucun' });
  const e = 0.02;
  for (const x of [-W / 2, W / 2 - e]) a.boite(x, x + e, yP, H - e, -D / 2 + 0.002, D / 2, bm, bois, { sans: ['haut'] });
  a.boite(-W / 2, W / 2, H - e, H, -D / 2, D / 2, bm, bois, { r: 0.004 });
  a.boite(-W / 2 + e, W / 2 - e, yP, H - e, -D / 2 + 0.03, D / 2 - 0.001, bm, bois, { sans: ['haut', 'gauche', 'droite', 'avant'] });
  const yt = yP + 0.13;
  tiroirs(a, -W / 2 + e, W / 2 - e, yP + 0.004, yt, -D / 2 + 0.03, [1], facade, 'laque', true);
  a.boite(-W / 2 + e + 0.003, W / 2 - e - 0.003, yt + 0.003, H - e - 0.003, -D / 2 + 0.011, -D / 2 + 0.03, 'laque', facade, { r: 0.0036 });
  a.boite(-0.05, 0.05, H - e - 0.035, H - e - 0.022, -D / 2 + 0.002, -D / 2 + 0.012, bm, bois);
};

/** LE BUREAU DE JEU : un grand plateau sombre, des pieds en équerre, un filet de couleur. */
const bureauJeu: Fabrique = (a, { W, D, H }, c) => {
  const peau = metalDe(c, 'noir');
  const [mm, metal] = peau;
  a.boite(-W / 2, W / 2, H - 0.028, H, -D / 2 + 0.003, D / 2, 'noir', TEINTES.anthracite, { r: [0.03, 0.006, 0.03], seg: 2 });
  a.boite(-W / 2 + 0.04, W / 2 - 0.04, H - 0.021, H - 0.011, -D / 2, -D / 2 + 0.006, 'laque', c.teinte ?? TEINTES.ardoiseBleue);
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.13);
    a.boite(x - 0.032, x + 0.032, 0, 0.03, -D / 2 + 0.03, D / 2 - 0.03, mm, metal, { r: 0.006 });
    barre(a, [x, 0.03, 0.1], [x, H - 0.06, -0.01], 0.024, 0.034, peau);
    a.boite(x - 0.03, x + 0.03, H - 0.062, H - 0.028, -D / 2 + 0.08, D / 2 - 0.08, mm, metal);
  }
  a.boite(-W / 2 + 0.16, W / 2 - 0.16, H - 0.14, H - 0.08, 0.02, 0.04, mm, metal);
};

/** Par la clé exacte du catalogue, en minuscules. */
export const MODELES_TABLES: Record<string, Fabrique | undefined> = {
  litbois: litBois,
  litbaldaquin: litBaldaquin,
  litcapitonne: litCapitonne,
  litmetal: litMetal,
  litplateforme: litPlateforme,
  tabletreteaux: tableTreteaux,
  tablecroisee: tableCroisee,
  tablemetal: tableMetal,
  tablecannelee: tableCannelee,
  tablemarbre: tablePiedCentral,
  tablesgigognes: tablesGigognes,
  tablebassegalet: tableGalet,
  tablebassetambour: tableTambour,
  tablebasseverre: tableDeVerre,
  tablebassebloc: tableBloc,
  bureautreteaux: tableTreteaux,
  bureaumetal: tableMetal,
  bureautiroirs: bureauTiroirs,
  bureaumural: bureauMural,
  secretaire,
  bureaujeu: bureauJeu,
};
