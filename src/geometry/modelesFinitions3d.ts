/**
 * CE QUI FINIT UNE PIÈCE — la tête de lit, la paroi de douche, le rideau et sa
 * tringle, le tapis de bain, le porte-papier, la claustra, les coussins, la
 * table mise. Ce qu'un débutant cherchait encore, deux appartements meublés.
 *
 * Aux matières et aux teintes qui servent déjà ailleurs : presque aucun appel de
 * dessin de plus. Chaque article vise soixante à quatre cents triangles.
 */
import { attribut, composer, deplacer, tourner, vitre, type Atelier, type Commande } from './modeles3d';
import { boisDe, housseDe, jonc, metalDe, type Fabrique, type Peau, type V3 } from './formes3d';
import { TEINTES, tonDe } from './teintes';

const CANNE = '#CDB894';
const OSIER = '#C39A6B';
/** Le bois choisi, celui de l'ambiance, ou la couleur dont on le peint. */
const boisPeint = (c: Commande, defaut: string): Peau => (c.teinte && !c.bois ? ['laque', c.teinte] : boisDe(c, defaut));

// ------------------------------------------------------------ la tête de lit

/** Les têtes de lit qu'on choisit. `bois` : elle prend un bois ; sinon, une housse. */
export const TETES_DE_LIT: { valeur: string; nom: string; bois?: true }[] = [
  { valeur: 'capitonnee', nom: 'Capitonnée' },
  { valeur: 'cannelee', nom: 'Cannelée' },
  { valeur: 'lattes', nom: 'Lattes', bois: true },
  { valeur: 'cannage', nom: 'Cannage', bois: true },
  { valeur: 'pleine', nom: 'Bois plein', bois: true },
];
/** Posée sans rien choisir : en bois clair (choix 84). La capitonnée verte surprenait ; elle reste au choix. */
export const TETE_D_OFFICE = 'pleine';
/** Une housse déjà choisie dit une tête tendue, comme avant. */
export const teteSeule = (tete: string | undefined, housse: string | undefined): string => tete ?? (housse ? 'capitonnee' : TETE_D_OFFICE);
export const teteEnBois = (valeur: string | undefined): boolean => !!TETES_DE_LIT.find((t) => t.valeur === valeur)?.bois;
/** La tête choisie pour ce lit, s'il en a une. */
export const teteChoisie = (c: Commande): string | undefined => TETES_DE_LIT.find((t) => t.valeur === attribut(c, 'Tete'))?.valeur;

/**
 * UNE TÊTE DE LIT, dans la place qu'on lui donne : de `-W/2` à `W/2`, de `y0` à
 * `y1`, sa belle face en `z0`, son dos en `z1`. Le lit la fait à sa largeur ;
 * seule, elle s'adosse au mur.
 */
export function teteDeLit(a: Atelier, [W, y0, y1, z0, z1]: [number, number, number, number, number], style: string, c: Commande) {
  const h = W / 2;
  if (!teteEnBois(style)) {
    const [mat, tissu] = housseDe(c, TEINTES.sauge);
    if (style === 'cannelee') {
      // Des boudins debout, d'une seule étoffe : la couture est dans l'ombre.
      const n = Math.max(4, Math.round(W / 0.12));
      const l = W / n;
      const R = Math.min(0.034, (z1 - z0) * 0.5);
      const ligne: [number, number, number, number, number][] = [];
      for (let k = 0; k < n; k++) {
        for (const [u, j] of [[0, 0.55], [0.18, 0.95], [0.5, 1], [0.82, 0.95]] as const) {
          const t = (u - 0.5) * 2;
          ligne.push([-h + (k + u) * l, z0 + R * t ** 4, t * 0.8, -1, j]);
        }
      }
      ligne.push([h, z0 + R, 1, -0.4, 0.8]);
      a.nappe(ligne, y0, y1 - R, mat, tissu);
      // Le dessus roule vers le mur, et les côtés ferment.
      a.nappe(ligne, y1 - R, y1, mat, tissu, ligne.map(([x, z, nx]) => [x, Math.max(z, z0 + R * 0.8), nx, -0.5, 1]));
      a.boite(-h, h, y0, y1, z0 + R * 0.8, z1, mat, tissu, { sans: ['bas', 'avant'] });
      return;
    }
    // Capitonnée : un cadre tendu, des carreaux bombés dedans.
    const b = 0.05;
    a.boite(-h, h, y0, y1, z0 + 0.02, z1, mat, tissu, { r: [0.02, 0.02, 0.016], seg: 2, sans: ['bas'] });
    const bas = Math.max(y0 + 0.02, y1 - 0.6);
    const [nx, ny] = [Math.max(3, Math.round((W - 2 * b) / 0.27)), Math.max(2, Math.round((y1 - b - bas) / 0.27))];
    const [lx, ly] = [(W - 2 * b) / nx, (y1 - b - bas) / ny];
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        a.boite(-h + b + i * lx, -h + b + (i + 1) * lx, bas + j * ly, bas + (j + 1) * ly, z0, z0 + 0.034, mat, tissu, { r: [0.034, 0.034, 0.03], seg: 1, sans: ['arriere'] });
      }
    }
    return;
  }
  // Sur un lit, la teinte est celle du linge : la tête garde son bois.
  const [bm, bois] = c.categorie === 'tetelit' ? boisPeint(c, 'chene') : boisDe(c, 'chene');
  const ep = Math.min(0.022, (z1 - z0) * 0.5);
  if (style === 'lattes') {
    // Le panneau sombre derrière, les lattes devant : c'est l'ombre entre elles qu'on lit.
    a.boite(-h, h, y0, y1, z0 + ep, z1, bm, tonDe(bois, 0.62), { sans: ['bas'] });
    const n = Math.max(6, Math.round(W / 0.062));
    const pas = W / n;
    for (let k = 0; k < n; k++) {
      const x = -h + k * pas + pas * 0.16;
      a.boite(x, x + pas * 0.68, y0, y1 - 0.001, z0, z0 + ep, bm, bois, { sans: ['bas', 'arriere'], debout: true });
    }
    return;
  }
  if (style === 'cannage') {
    const m = 0.055;
    const n = W > 1.25 ? 3 : 2;
    a.boite(-h, h, y1 - m, y1, z0, z1, bm, bois, { r: 0.008, seg: 2 });
    a.boite(-h + m, h - m, y0, y0 + m, z0 + 0.002, z1, bm, bois, { sans: ['gauche', 'droite'] });
    for (let k = 0; k <= n; k++) {
      const x = -h + ((W - m) * k) / n;
      a.boite(x, x + m, y0, y1 - m, z0 + (k % n ? 0.001 : 0), z1, bm, bois, { sans: ['haut', 'bas'], debout: true });
    }
    // La toile de canne, et sa trame : deux brins sur trois, dans l'ombre de la maille.
    a.boite(-h + m, h - m, y0 + m, y1 - m, z0 + 0.014, z1 - 0.006, 'papier', CANNE, { sans: ['gauche', 'droite', 'haut', 'bas'] });
    for (let p = 0; p < n; p++) {
      const [x0, x1] = [-h + ((W - m) * p) / n + m, -h + ((W - m) * (p + 1)) / n];
      const q = Math.max(3, Math.round((x1 - x0) / 0.075));
      for (let k = 1; k < q; k++) {
        const x = x0 + ((x1 - x0) * k) / q;
        a.boite(x - 0.004, x + 0.004, y0 + m, y1 - m, z0 + 0.0128, z0 + 0.014, 'papier', tonDe(CANNE, 0.78), { sans: ['arriere', 'gauche', 'droite', 'haut', 'bas'] });
      }
      const r = Math.max(3, Math.round((y1 - y0 - 2 * m) / 0.075));
      for (let k = 1; k < r; k++) {
        const y = y0 + m + ((y1 - y0 - 2 * m) * k) / r;
        a.boite(x0, x1, y - 0.004, y + 0.004, z0 + 0.0116, z0 + 0.0128, 'papier', tonDe(CANNE, 0.84), { sans: ['arriere', 'gauche', 'droite', 'haut', 'bas'] });
      }
    }
    return;
  }
  // Bois plein : de longues planches couchées, une arête douce, un joint creux.
  const n = Math.max(2, Math.round((y1 - y0) / 0.3));
  const l = (y1 - y0) / n;
  for (let k = 0; k < n; k++) a.boite(-h, h, y0 + k * l + (k ? 0.004 : 0), y0 + (k + 1) * l, z0, z1, bm, tonDe(bois, k % 2 ? 0.95 : 1), { r: 0.008, seg: 2, ...(k ? {} : { sans: ['bas'] }) });
}

const teteLit: Fabrique = (a, { W, D, H }, c) => teteDeLit(a, [W, 0, H, -D / 2, D / 2], teteSeule(teteChoisie(c), attribut(c, 'Housse')), c);

// ------------------------------------------------------------ la crédence, en panneau

/** Ce dont on fait une crédence : au mur derrière la cuisine (voir `revetements`), ou en panneau posé seul. */
export const CREDENCES: { valeur: string; nom: string; hex: string; mat: Peau[0]; carreaux?: true; panneauSeul?: true }[] = [
  { valeur: 'carreaux', nom: 'Carreaux', hex: '#EAE6DD', mat: 'ceramique', carreaux: true },
  { valeur: 'blanc', nom: 'Verre blanc', hex: '#F1F0EC', mat: 'laque' },
  { valeur: 'vert', nom: 'Carreaux verts', hex: '#7F8C76', mat: 'ceramique', carreaux: true },
  { valeur: 'bois', nom: 'Bois', hex: '#C39A6B', mat: 'bois', panneauSeul: true },
  { valeur: 'marbre', nom: 'Pierre claire', hex: '#EDEAE3', mat: 'pierre' },
  { valeur: 'noir', nom: 'Pierre noire', hex: '#3B3D40', mat: 'pierre' },
  { valeur: 'inox', nom: 'Inox', hex: '#B9BDBF', mat: 'inox', panneauSeul: true },
];
/** Celles qu'on voit aussi au mur d'une cuisine : ses faces n'ont qu'une couleur, ni fil du bois ni brossé. */
export const CREDENCES_AU_MUR = CREDENCES.filter((c) => !c.panneauSeul);
export const credenceDite = (valeur: string | undefined) => CREDENCES.find((x) => x.valeur === valeur);

const credence: Fabrique = (a, { W, D, H }, c) => {
  const p = credenceDite(attribut(c, 'Credence')) ?? CREDENCES[0];
  const teinte = c.teinte ?? p.hex;
  if (!p.carreaux) return a.boite(-W / 2, W / 2, 0, H, -D / 2, D / 2, c.teinte ? 'laque' : p.mat, teinte, { r: [0, 0.003, 0.003] });
  // Le fond fait le joint ; les carreaux, deux à deux décalés, dessus.
  a.boite(-W / 2, W / 2, 0, H, -D / 2 + 0.003, D / 2, p.mat, tonDe(teinte, 0.72));
  const ny = Math.max(2, Math.round(H / 0.11));
  const large = Math.max(0.2, W / 22);
  const j = 0.002;
  for (let r = 0; r < ny; r++) {
    for (let x = -W / 2 - (r % 2 ? large / 2 : 0), k = 0; x < W / 2 - 0.01; x += large, k++) {
      const [x0, x1] = [Math.max(-W / 2 + j, x + j), Math.min(W / 2 - j, x + large - j)];
      if (x1 - x0 < 0.01) continue;
      a.boite(x0, x1, (r * H) / ny + j, ((r + 1) * H) / ny - j, -D / 2, -D / 2 + 0.003, p.mat, tonDe(teinte, [1, 0.95, 1.03, 0.97, 1.01][(k * 2 + r) % 5]), { sans: ['arriere', 'bas', 'haut', 'gauche', 'droite'] });
    }
  }
};

// ------------------------------------------------------------ la salle d'eau

/** LA PAROI DE DOUCHE SEULE : un grand verre, son profilé, la barre qui le tient. */
const paroiDouche: Fabrique = (a, { W, D, H }, c) => {
  const [mat, metal] = metalDe(c, 'acier');
  const h = W / 2;
  const e = 0.004;
  vitre(a, [-h + 0.012, h, 0.012, H - 0.014, -e, e], ['droite', 'haut']);
  // Le profilé du mur, le seuil, et la barre en tête.
  a.boite(-h, -h + 0.018, 0, H, -D / 2, D / 2, mat, metal, { r: 0.003 });
  a.boite(-h + 0.024, h, 0, 0.014, -0.012, 0.012, mat, metal, { sans: ['gauche'] });
  a.boite(-h + 0.024, h, H - 0.014, H, -0.008, 0.008, mat, metal, { sans: ['gauche'] });
  if (attribut(c, 'Paroi') === 'verriere') {
    // Les petits bois d'une verrière, des deux côtés du verre.
    const n = Math.max(2, Math.round(W / 0.34));
    for (let k = 1; k < n; k++) {
      const x = -h + 0.024 + ((W - 0.024) * k) / n;
      a.boite(x - 0.009, x + 0.009, 0.014, H - 0.022, -0.009, 0.009, mat, metal, { sans: ['haut', 'bas'] });
    }
    a.boite(h - 0.018, h, 0.014, H - 0.022, -0.0095, 0.0095, mat, metal, { sans: ['haut', 'bas'] });
    for (let k = 1; k < 4; k++) {
      const y = (H * k) / 4;
      a.boite(-h + 0.024, h - 0.018, y - 0.009, y + 0.009, -0.0085, 0.0085, mat, metal, { sans: ['gauche', 'droite'] });
    }
  }
};

/** LE RIDEAU DE DOUCHE : sa tringle d'un mur à l'autre, ses anneaux, une toile à plis larges. */
const rideauDouche: Fabrique = (a, { W, D, H }, c) => {
  const [mat, metal] = metalDe(c, 'acier');
  const h = W / 2;
  const y = H - 0.02;
  a.tube([-h + 0.006, y, 0], [h - 0.006, y, 0], 0.011, 0.011, mat, metal, { seg: 8, bouts: 'aucun' });
  for (const s of [-1, 1]) a.tube([s * (h - 0.006), y, 0], [s * h, y, 0], 0.02, 0.02, mat, metal, { seg: 12 });
  const part = { ouverts: 0.3, mi: 0.58, fermes: 0.97 }[attribut(c, 'Ouverture') ?? 'mi'] ?? 0.58;
  const L = (W - 0.06) * part;
  const plis = Math.max(4, Math.round(W / 0.17));
  // Quatre points par pli, à plat dessus et dessous : ils touchent à sept dixièmes de l'onde.
  const fond = Math.min((D / 2 - 0.004) * 1.41, 0.064);
  const teinte = c.teinte ?? TEINTES.ecru;
  const raye = attribut(c, 'Motif') === 'rayures';
  const [haut, bas]: [number, number, number, number, number][][] = [[], []];
  const n = plis * 4;
  for (let k = 0; k <= n; k++) {
    const t = (k / 4 + 0.125) * Math.PI * 2;
    const x = -h + 0.03 + (L * k) / n;
    const p = [x, Math.sin(t), -Math.cos(t) * 0.75, -1] as const;
    const jour = 1.06 - 0.16 * Math.sin(t);
    haut.push([p[0], p[1] * fond * 0.5, p[2], p[3], jour]);
    bas.push([p[0], p[1] * fond, p[2], p[3], jour]);
  }
  const [y0, y1] = [0.02, y - 0.02];
  // La toile se voit des deux côtés, de la pièce comme de la douche.
  const toile = (a0: number, a1: number, couleur: string) => {
    const au = (v: number) => haut.map((q, k): [number, number, number, number, number] => [q[0], bas[k][1] + (q[1] - bas[k][1]) * ((v - y0) / (y1 - y0)), q[2], q[3], q[4]]);
    const [l0, l1] = [au(a0), au(a1)];
    a.nappe(l0, a0, a1, 'linge', couleur, l1);
    const dos = (l: typeof l0) => [...l].reverse().map(([x, z, nx, nz, j]): [number, number, number, number, number] => [x, z + 0.0015, -nx, -nz, j]);
    a.nappe(dos(l0), a0, a1, 'linge', couleur, dos(l1));
  };
  if (raye) for (let k = 0; k < 5; k++) toile(y0 + ((y1 - y0) * k) / 5, y0 + ((y1 - y0) * (k + 1)) / 5, k % 2 ? teinte : tonDe(teinte, 0.72));
  else toile(y0, y1, teinte);
  for (let k = 0; k <= plis; k += 1) {
    const x = -h + 0.03 + (L * k) / plis;
    a.boite(x - 0.003, x + 0.003, y1 - 0.004, y + 0.016, -0.015, 0.015, mat, metal, { sans: ['bas'] });
  }
};

/** LE TAPIS DE BAIN : une éponge épaisse, arêtes rondes, ses deux côtes. */
const tapisBain: Fabrique = (a, { W, D, H }, c) => {
  const t = c.teinte ?? TEINTES.linge;
  a.boite(-W / 2, W / 2, 0, H * 0.82, -D / 2, D / 2, 'tissu', t, { r: [0.02, H * 0.6, 0.02], seg: 2, sans: ['bas'] });
  const m = 0.05;
  const motif = attribut(c, 'Motif') ?? 'cotes';
  const bande = (x0: number, x1: number, z0: number, z1: number, ton: number) =>
    a.boite(x0, x1, H * 0.7, H, z0, z1, 'tissu', tonDe(t, ton), { r: [0.008, H * 0.3, 0.008], sans: ['bas'] });
  if (motif === 'bordure') bande(-W / 2 + m, W / 2 - m, -D / 2 + m, D / 2 - m, 0.9);
  else {
    const n = Math.max(4, Math.round(W / 0.1));
    const l = (W - 0.04) / n;
    for (let k = 0; k < n; k++) bande(-W / 2 + 0.02 + k * l + 0.008, -W / 2 + 0.02 + (k + 1) * l - 0.008, -D / 2 + 0.02, D / 2 - 0.02, motif === 'rayures' && k % 2 ? 0.7 : 0.97);
  }
};

/** Une serviette pliée sur sa barre : un pan devant, plus long, un pan derrière. */
function servietteSurBarre(a: Atelier, x0: number, x1: number, y: number, z: number, [devant, derriere]: [number, number], teinte: string) {
  const r = 0.013;
  const e = 0.006;
  const profil = (k: number): [number, number][] => [
    [y - devant, z - r - k], [y - 0.01, z - r - k], [y + (r + k) * 0.75, z - (r + k) * 0.6], [y + (r + k) * 0.75, z + (r + k) * 0.6], [y - 0.01, z + r + k], [y - derriere, z + r + k],
  ];
  const dehors = profil(e);
  for (let k = 0; k + 1 < dehors.length; k++) {
    const [[yA, zA], [yB, zB]] = [dehors[k], dehors[k + 1]];
    const n: V3 = [0, -(zA - zB), -(yB - yA)];
    a.polygone([[x0, yA, zA], [x1, yA, zA], [x1, yB, zB], [x0, yB, zB]], n, 'linge', teinte);
  }
  for (const [x, s] of [[x0, -1], [x1, 1]] as const) {
    a.polygone([[x, y - devant, z - r - e], [x, y - devant, z - 0.002], [x, y, z - 0.002], [x, y, z - r - e]], [s, 0, 0], 'linge', teinte);
    a.polygone([[x, y - derriere, z + 0.002], [x, y - derriere, z + r + e], [x, y, z + r + e], [x, y, z + 0.002]], [s, 0, 0], 'linge', teinte);
  }
  a.polygone([[x0, y - devant, z - r - e], [x1, y - devant, z - r - e], [x1, y - devant, z - 0.002], [x0, y - devant, z - 0.002]], [0, -1, 0], 'linge', teinte);
  // Le liteau, près du bas.
  a.polygone([[x0, y - devant + 0.05, z - r - e - 0.0006], [x1, y - devant + 0.05, z - r - e - 0.0006], [x1, y - devant + 0.085, z - r - e - 0.0006], [x0, y - devant + 0.085, z - r - e - 0.0006]], [0, 0, -1], 'linge', tonDe(teinte, 0.8));
}

/** LE PORTE-SERVIETTES MURAL : deux barres étagées, une grande serviette, une petite. */
const porteServiettes: Fabrique = (a, { W, D, H }, c) => {
  const [mat, metal] = metalDe(c, 'noir');
  const h = W / 2;
  const yH = H - 0.03;
  const [zA, zB] = [-D / 2 + 0.021, Math.min(D / 2 - 0.03, D * 0.16)];
  for (const s of [-1, 1]) {
    a.boite(s * h, s * (h - 0.018), H - 0.06, H, D / 2 - 0.008, D / 2, mat, metal, { r: 0.003 });
    a.boite(s * h, s * (h - 0.01), yH - 0.006, yH + 0.006, zA - 0.006, D / 2 - 0.008, mat, metal, { sans: ['arriere'] });
  }
  for (const z of [zA, zB]) a.tube([-h + 0.005, yH, z], [h - 0.005, yH, z], 0.007, 0.007, mat, metal, { seg: 7, bouts: 'aucun' });
  const t = c.teinte ?? TEINTES.linge;
  servietteSurBarre(a, -h + 0.05, -h + 0.05 + (W - 0.1) * 0.58, yH, zA, [H - 0.03, (H - 0.05) * 0.7], t);
  servietteSurBarre(a, h - 0.05 - (W - 0.1) * 0.34, h - 0.05, yH, zA, [H * 0.52, H * 0.4], tonDe(t, 0.9));
};

/** LE PORTE-PAPIER : une platine au mur, un bras, un rouleau entamé. */
const portePapier: Fabrique = (a, { W, D, H }, c) => {
  const [mat, metal] = metalDe(c, 'noir');
  const r = Math.min(0.05, D * 0.5, H * 0.42);
  const [yC, zC] = [H - 0.012 - r, -D / 2 + r];
  a.boite(W / 2 - 0.05, W / 2, yC + r - 0.038, H, D / 2 - 0.008, D / 2, mat, metal, { r: 0.004 });
  a.boite(-W / 2, W / 2, H - 0.008, H, -D / 2, D / 2 - 0.004, mat, metal, { r: 0.003 });
  // Le bras descend et traverse le rouleau.
  a.boite(W / 2 - 0.01, W / 2, yC - 0.008, H - 0.008, zC - 0.008, zC + 0.008, mat, metal, { sans: ['haut'] });
  a.tube([-W / 2 + 0.006, yC, zC], [W / 2 - 0.01, yC, zC], 0.0075, 0.0075, mat, metal, { seg: 8, bouts: 'haut' });
  const [x0, x1] = [-W / 2 + 0.014, W / 2 - 0.022];
  const papier = c.teinte ?? TEINTES.linge;
  a.tube([x0, yC, zC], [x1, yC, zC], r - 0.001, r - 0.001, 'papier', papier, { seg: 18 });
  // Le mandrin de carton, et la feuille qui pend derrière.
  a.tube([x0 - 0.0006, yC, zC], [x0, yC, zC], 0.021, 0.021, 'papier', tonDe(CANNE, 0.7), { seg: 12, bouts: 'bas' });
  a.boite(x0 + 0.001, x1 - 0.001, 0, yC, -D / 2, -D / 2 + 0.0015, 'papier', tonDe(papier, 0.97), { sans: ['haut'] });
};

// ------------------------------------------------------------ séparer, ranger

/** LA CLAUSTRA : des lattes debout entre deux traverses ; le jour passe, la pièce est coupée en deux. */
const claustra: Fabrique = (a, { W, D, H }, c) => {
  const [mat, bois] = boisPeint(c, 'chene');
  const h = W / 2;
  const t = 0.04;
  a.boite(-h, h, 0, t, -D / 2, D / 2, mat, bois, { r: 0.004, sans: ['bas'] });
  a.boite(-h, h, H - t, H, -D / 2, D / 2, mat, bois, { r: 0.004 });
  const large = 0.032;
  const n = Math.max(3, Math.round((W - large) / 0.095));
  for (let k = 0; k <= n; k++) {
    const x = -h + 0.004 + ((W - large - 0.008) * k) / n;
    a.boite(x, x + large, t, H - t, -D / 2 + 0.006, D / 2 - 0.006, mat, bois, { sans: ['haut', 'bas'], debout: true });
  }
};

/** LE PARAVENT : ses volets en accordéon, un cadre de bois, une toile tendue. */
const paravent: Fabrique = (a, { W, D, H }, c) => {
  const [mat, bois] = boisDe(c, 'naturel');
  const n = Math.max(2, Math.round(W / 0.5));
  const e = 0.022;
  const pas = (W - 0.02) / n;
  const creux = Math.max(0.02, D - 0.026);
  const l = Math.hypot(pas, creux);
  const angle = Math.atan2(creux, pas);
  const motif = attribut(c, 'Motif') ?? 'toile';
  const b = 0.034;
  const [x0, x1] = [-l / 2 + 0.006, l / 2 - 0.006];
  const pied = 0.07;
  for (let k = 0; k < n; k++) {
    const s = k % 2 ? 1 : -1;
    a.avec(composer(deplacer(-W / 2 + 0.01 + pas * (k + 0.5), 0, 0), tourner('y', s * angle)), () => {
      for (const x of [x0, x1 - b]) a.boite(x, x + b, 0, H, -e / 2, e / 2, mat, bois, { sans: ['bas'], debout: true });
      for (const y of [pied, H - b - 0.02]) a.boite(x0 + b, x1 - b, y, y + b, -e / 2 + 0.001, e / 2 - 0.001, mat, bois, { sans: ['gauche', 'droite'] });
      const [y0, y1] = [pied + b, H - b - 0.02];
      const sansBords = { sans: ['gauche', 'droite', 'haut', 'bas'] as ('gauche' | 'droite' | 'haut' | 'bas')[] };
      if (motif === 'lattes') {
        const q = 7;
        for (let i = 0; i < q; i++) {
          const y = y0 + ((y1 - y0) * (i + 0.5)) / q;
          a.boite(x0 + b, x1 - b, y - (y1 - y0) * 0.055, y + (y1 - y0) * 0.055, -0.006, 0.006, mat, bois, { sans: ['gauche', 'droite'] });
        }
      } else if (motif === 'cannage') a.boite(x0 + b, x1 - b, y0, y1, -0.004, 0.004, 'papier', c.teinte ?? CANNE, sansBords);
      else a.boite(x0 + b, x1 - b, y0, y1, -0.004, 0.004, 'tissu', c.teinte ?? TEINTES.ecru, sansBords);
    });
  }
};

/** Le corps d'une table à abattants (m), et l'abattant qui pend de chaque côté. */
const CORPS = 0.26;
/** LA TABLE PLIANTE : un corps étroit à tiroirs, deux abattants qui se lèvent sur leur pied. */
const tablePliante: Fabrique = (a, { W, D, H }, c) => {
  const [mat, bois] = boisPeint(c, 'chene');
  const ep = 0.022;
  // Ce qui dépasse du corps dit ce qui est levé : rien, un abattant, ou les deux.
  const leves = W < 0.5 ? 0 : W < 1.05 ? 1 : 2;
  const pend = ep * (2 - leves);
  const k = Math.min(CORPS, W - pend);
  const xC = leves === 1 ? W / 2 - ep - k / 2 : 0;
  const aile = leves ? (W - k - pend) / leves : Math.min(0.56, H - 0.12);
  const [c0, c1] = [xC - k / 2, xC + k / 2];
  a.boite(c0, c1, H - ep, H, -D / 2, D / 2, mat, bois, { r: 0.004 });
  // Le caisson : deux joues, une traverse au sol, trois tiroirs en façade.
  for (const z of [-D / 2 + 0.05, D / 2 - 0.05 - ep]) a.boite(c0 + 0.02, c1 - 0.02, 0, H - ep, z, z + ep, mat, bois, { sans: ['haut', 'bas'], debout: true });
  a.boite(c0 + 0.03, c1 - 0.03, H - 0.44, H - ep, -D / 2 + 0.05 + ep, D / 2 - 0.05 - ep, mat, tonDe(bois, 0.9), { sans: ['haut', 'avant', 'arriere'] });
  for (let t = 0; t < 2; t++) {
    const y = H - ep - 0.012 - (t + 1) * 0.19;
    a.boite(c0 + 0.032, c1 - 0.032, y, y + 0.18, -D / 2 + 0.042, -D / 2 + 0.051, mat, bois, { r: 0.003, sans: ['arriere'] });
    a.tube([xC, y + 0.09, -D / 2 + 0.042], [xC, y + 0.09, -D / 2 + 0.026], 0.008, 0.011, 'noir', TEINTES.noir, { seg: 8, bouts: 'haut' });
  }
  for (const s of [-1, 1] as const) {
    const leve = leves === 2 || (leves === 1 && s === -1);
    const bord = s < 0 ? c0 : c1;
    if (!leve) {
      // Replié, il pend le long du corps.
      const bas = H - ep - (leves === 1 ? Math.min(0.56, H - 0.12) : aile);
      a.boite(bord, bord + s * ep, bas, H - 0.002, -D / 2, D / 2, mat, bois, { r: 0.004 });
      continue;
    }
    const bout = bord + s * aile;
    a.boite(bord + s * 0.002, bout, H - ep, H, -D / 2, D / 2, mat, bois, { r: 0.004 });
    // Son pied, en portique, ouvert sous lui.
    const x = bord + s * aile * 0.62;
    for (const z of [-D / 2 + 0.12, D / 2 - 0.12]) a.boite(x - 0.017, x + 0.017, 0, H - ep, z - 0.017, z + 0.017, mat, bois, { sans: ['haut', 'bas'], debout: true });
    for (const y of [0.09, H - ep - 0.05]) a.boite(x - 0.011, x + 0.011, y, y + 0.035, -D / 2 + 0.137, D / 2 - 0.137, mat, bois, { sans: ['avant', 'arriere'] });
  }
};

/** L'ÉTAGÈRE D'ANGLE : des quarts de rond, dans le coin ; les deux murs la tiennent. Le coin est à droite, au fond. */
const etagereAngle: Fabrique = (a, { W, D, H }, c) => {
  const [mat, bois] = boisPeint(c, 'chene');
  const ep = 0.022;
  const n = Math.max(2, Math.round(H / 0.36));
  const seg = 9;
  const [X, Z] = [W / 2, D / 2];
  // L'arc, de la joue du mur de droite à celle du mur du fond, et le coin.
  const b = 0.03;
  const arc = Array.from({ length: seg + 1 }, (_, k): [number, number] => {
    const t = (k / seg) * (Math.PI / 2);
    return [Math.cos(t), Math.sin(t)];
  });
  const bord: [number, number][] = [[X, -Z], ...arc.map(([u, v]): [number, number] => [X - b - (W - b) * v, Z - b - (D - b) * u]), [-X, Z]];
  for (let k = 0; k <= n; k++) {
    const y = k === 0 ? 0.06 : 0.06 + ((H - 0.06 - ep) * k) / n;
    const dalle = (h: number): V3[] => [...bord, [X, Z] as [number, number]].map(([x, z]) => [x, h, z]);
    a.polygone(dalle(y + ep), [0, 1, 0], mat, bois);
    a.polygone(dalle(y), [0, -1, 0], mat, tonDe(bois, 0.8));
    const nor = bord.map(([x, z]): V3 => [x - X, 0, z - Z]);
    a.bande(bord.map(([x, z]): V3 => [x, y, z]), bord.map(([x, z]): V3 => [x, y + ep, z]), nor, nor, mat, bois, false);
  }
  // Deux joues minces contre les murs : elle se tient, et ne montre pas le coin nu.
  a.boite(X - 0.016, X, 0, H, -Z + 0.012, Z - 0.0005, mat, bois, { debout: true, sans: ['bas'] });
  a.boite(-X + 0.012, X - 0.016, 0, H, Z - 0.016, Z, mat, bois, { debout: true, sans: ['bas', 'droite'] });
};

// ------------------------------------------------------------ ce qui se pose

/** LE PANIER TRESSÉ : des rangs d'osier, un bord roulé, deux anses. */
const panierTresse: Fabrique = (a, { W, D, H }, c) => {
  const R = W / 2 - 0.006;
  const sz = (D / 2 - 0.006) / R;
  const osier = c.teinte ?? OSIER;
  const h = H * 0.8;
  const n = 6;
  const r = (t: number) => R * (0.84 + 0.16 * Math.sin(t * Math.PI * 0.5));
  for (let k = 0; k < n; k++) a.tour([[r(k / n), (k * h) / n], [r((k + 1) / n), ((k + 1) * h) / n]], 0, 0, 'papier', tonDe(osier, k % 2 ? 1.04 : 0.82), { seg: 14, sz });
  a.tour([[R, h - 0.004], [R + 0.005, h + 0.004], [R, h + 0.01], [R * 0.92, h, true], [R * 0.84, h * 0.3], [0, h * 0.26]], 0, 0, 'papier', tonDe(osier, 0.92), { seg: 14, sz });
  for (const s of [-1, 1]) {
    const arc = [0, 1, 2, 3, 4].map((k): V3 => {
      const t = (k / 4) * Math.PI;
      return [s * (R - 0.004), h + (H - h - 0.006) * Math.sin(t), Math.cos(t) * D * 0.2];
    });
    jonc(a, arc, 0.006, 'papier', tonDe(osier, 0.82), { seg: 5 });
  }
};

/** LA BOÎTE DE RANGEMENT : du tissu tendu, un couvercle qui coiffe, son étiquette. */
const boiteRangement: Fabrique = (a, { W, D, H }, c) => {
  const t = c.teinte ?? TEINTES.lin;
  const hC = Math.min(0.05, H * 0.28);
  const j = 0.005;
  a.boite(-W / 2 + j, W / 2 - j, 0, H - hC + 0.004, -D / 2 + j, D / 2 - j, 'tissu', t, { r: [0.006, 0.006, 0.006], sans: ['haut', 'bas'] });
  a.boite(-W / 2, W / 2, H - hC, H, -D / 2, D / 2, 'tissu', tonDe(t, 0.93), { r: 0.006 });
  const l = Math.min(0.038, W * 0.16);
  const y = (H - hC) * 0.56;
  a.boite(-l, l, y - 0.014, y + 0.014, -D / 2 + 0.002, -D / 2 + j, 'papier', TEINTES.linge, { sans: ['arriere'] });
};

/** LES COUSSINS : deux ou trois, pincés aux coins, appuyés l'un contre l'autre sur le dossier. */
const coussins: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, TEINTES.terreCuite);
  const n = Math.max(1, Math.round(W / 0.37));
  const cote = Math.min(0.45, W - 0.02, H * 1.04);
  const tons = [tissu, tonDe(tissu, 0.76), tonDe(tissu, 1.14)];
  const penche = 0.42;
  const long = Math.min((H - 0.035) / Math.cos(penche), cote);
  for (let k = 0; k < n; k++) {
    const x = n === 1 ? 0 : -W / 2 + cote / 2 + 0.004 + ((W - cote - 0.008) * k) / (n - 1);
    const devant = k % 2 ? 0.014 : 0;
    const z0 = -D / 2 - 0.012 - devant * 0.5;
    a.avec(composer(deplacer(x, 0.024, z0), tourner('x', penche)), () =>
      a.coussin(-cote / 2, cote / 2, 0, long * (k % 2 ? 0.92 : 1), 0.004, 0.004 + Math.min(0.14, D * 0.43), 'z', k % 2 ? 'linge' : mat, k % 2 ? (c.teinte ? tons[1] : TEINTES.linge) : tons[k % 3], { pince: 0.06, n: 5, dos: 'simple' }),
    );
  }
};

/** LE PLAID PLIÉ : ses épaisseurs qui se voient par la tranche, ses franges sur un bord. */
const plaid: Fabrique = (a, { W, D, H }, c) => {
  const [mat, t] = housseDe(c, TEINTES.ecru);
  const n = 3;
  const e = H / n;
  const fr = Math.min(0.045, D * 0.16);
  const raye = attribut(c, 'Motif') === 'rayures';
  for (let k = 0; k < n; k++) {
    const d = k * 0.004;
    a.boite(-W / 2 + d, W / 2 - d * 1.5, k * e, (k + 1) * e, -D / 2 + fr + d, D / 2 - d, mat, tonDe(t, 1 - 0.05 * (n - 1 - k)), { r: [e * 0.45, e * 0.45, e * 0.45], seg: 2, ...(k ? {} : { sans: ['bas'] }) });
  }
  if (raye) for (const f of [0.16, 0.26, 0.74, 0.84]) a.boite(-W / 2 + W * f - 0.012, -W / 2 + W * f + 0.012, H - 0.0008, H + 0.0006, -D / 2 + fr + 0.02, D / 2 - 0.022, mat, tonDe(t, 0.6), { sans: ['bas', 'gauche', 'droite', 'avant', 'arriere'] });
  // Les franges : une languette sur deux, posées à plat.
  const m = Math.min(26, Math.max(8, Math.round(W / 0.032)));
  const y = Math.min(0.012, e * 0.5);
  for (let k = 0; k < m; k++) {
    const x = -W / 2 + 0.008 + ((W - 0.024) * k) / (m - 1);
    a.polygone([[x, y, -D / 2 + fr + e * 0.4], [x + 0.009, y, -D / 2 + fr + e * 0.4], [x + 0.007, 0.002, -D / 2 + (k % 2 ? 0.004 : 0)], [x + 0.002, 0.002, -D / 2 + (k % 2 ? 0.004 : 0)]], [0, 1, -0.3], mat, tonDe(t, k % 2 ? 0.86 : 0.96));
  }
};

/** Un couvert prend soixante centimètres de table. */
const COUVERT = 0.6;
export const colonnesDeCouverts = (W: number): number => Math.max(1, Math.round((W + 0.14) / COUVERT));

/** LA TABLE MISE : par convive, une assiette, un verre, une serviette et ses couverts. On les compte à la taille. */
const vaisselle: Fabrique = (a, { W, D, H }, c) => {
  const n = colonnesDeCouverts(W);
  const faces = D > 0.5 ? [-1, 1] : [-1];
  const R = Math.min(0.135, D * 0.45);
  const email = c.teinte ?? TEINTES.ceramique;
  const large = W / n;
  const seg = n * faces.length > 4 ? 12 : 16;
  for (const s of faces) {
    for (let k = 0; k < n; k++) {
      const x = -W / 2 + large * (k + 0.5);
      a.avec(composer(deplacer(x, 0, 0), tourner('y', s < 0 ? 0 : Math.PI)), () => {
        const z = -D / 2 + R + 0.012;
        a.tour([[R * 0.6, 0.001], [R, 0.015, true], [R * 0.6, 0.006, true]], 0, z, 'ceramique', email, { seg });
        // Une petite assiette dessus, d'un autre ton.
        a.tour([[R * 0.7, 0.019, true], [R * 0.46, 0.0115, true], [0, 0.011]], 0, z, 'ceramique', tonDe(email, 0.93), { seg });
        const g = Math.min(large / 2 - 0.006, R + 0.072);
        a.boite(-g, -R - 0.012, 0, 0.006, z - 0.09, z + 0.09, 'linge', TEINTES.linge, { sans: ['bas'] });
        a.boite(-g + 0.016, -g + 0.028, 0.006, 0.009, z - 0.08, z + 0.08, 'inox', TEINTES.inox, { sans: ['bas', 'avant', 'arriere'] });
        a.boite(R + 0.016, R + 0.03, 0, 0.004, z - 0.085, z + 0.085, 'inox', TEINTES.inox, { sans: ['bas', 'avant', 'arriere'] });
        const rv = 0.031;
        // Le verre, derrière l'assiette, à droite.
        const [xv, zv] = [Math.min(large / 2 - rv - 0.002, R * 0.82), D > 0.5 ? Math.min(z + R * 0.95, -rv - 0.004) : D / 2 - rv - 0.002];
        a.tour([[rv * 0.8, 0.001, true], [rv, H, true], [rv * 0.72, 0.012, true]], xv, zv, 'verre', TEINTES.verre, { seg: 9 });
      });
    }
  }
};

/** Ces modèles, par clé en minuscules (voir `fabriquer`). */
export const MODELES_FINITIONS: Record<string, Fabrique | undefined> = {
  tetelit: teteLit,
  credence,
  paroidouche: paroiDouche,
  rideaudouche: rideauDouche,
  tapisbain: tapisBain,
  porteserviettes: porteServiettes,
  portepapier: portePapier,
  claustra,
  paravent,
  tablepliante: tablePliante,
  etagereangle: etagereAngle,
  paniertresse: panierTresse,
  boiterangement: boiteRangement,
  coussins,
  plaid,
  vaisselle,
};
