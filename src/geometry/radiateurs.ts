/**
 * LES RADIATEURS, LUS DANS LA PROFONDEUR.
 *
 * RoomPlan n'a pas de catégorie pour eux : le mur ressort nu sous la fenêtre. Le
 * LiDAR les voit, et le natif rend ce qui se tient devant chaque mur (`devant`,
 * `RoomScanAbords.swift`). Un radiateur est une boîte mince ACCROCHÉE au mur :
 * le mur se voit au-dessus, à côté, et dessous, entre elle et le sol. Un meuble
 * touche le sol, un rideau monte, une tablette n'a pas de hauteur.
 *
 * Un radiateur faux coûte plus cher qu'un radiateur manqué : dans le doute, on
 * ne pose rien, on ne demande rien, et la raison part au relevé brut.
 *
 * Il entre au plan comme un meuble de RoomPlan, avec un identifiant de relevé :
 * l'étage, la pièce de plus, « ce qu'on a retiré ne revient pas », la pièce vue
 * par la porte, tout vaut pour lui sans une ligne de plus.
 */
import type { DevantDeMur, ObjectData, RadiateurLu, ScanResult, SurfaceData } from 'react-native-room-scan';
import { deplier, nuDuMur, type CelluleDeMur } from './retours';

/**
 * CE QU'ON TROUVE DANS LE COMMERCE (m) : un panneau d'acier à deux nappes sort de
 * 15 cm du mur, support compris ; un meuble à chaussures commence à 17, et un scan
 * bruité le lit 1,7 cm trop mince : aucune marge au-delà de 15. Accroché
 * à 10 ou 15 cm du sol, 20 au plus, et cinq de plus pour l'erreur de lecture ; de
 * 30 à 90 cm de haut.
 */
export const RADIATEUR = {
  avanceMin: 0.055, avanceMax: 0.15, largeurMin: 0.36, largeurMax: 2.6,
  hautMin: 0.28, hautMax: 0.95, basMin: 0.05, basMax: 0.25, sommetMax: 1.1,
};
const COL = 0.04;
const BANDE = 0.1;
/** Au-dessus, plus rien ne nous intéresse. */
const BANDES = 17;

const pese = (cs: readonly { n: number }[]) => cs.reduce((t, c) => t + c.n, 0);
const mediane = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

type Raison = NonNullable<RadiateurLu['raison']>;
/** Ce qu'on lit d'un mur, dans son repère : le long, depuis son pied, vers la pièce. */
interface Lu { de: number; a: number; bas: number; haut: number; avance: number; raison?: Raison }
/** Un meuble que RoomPlan met contre ce mur. */
interface Zone { de: number; a: number; bas: number; haut: number }

/** `meubles` : ce que RoomPlan met contre ce mur. */
export function lireLesRadiateurs(brutes: readonly CelluleDeMur[], L: number, meubles: readonly Zone[] = []): Lu[] {
  const nu = nuDuMur(brutes);
  if (!nu) return [];
  const cells = brutes.filter((c) => c.v < BANDES * BANDE).map((c) => ({ ...c, w: c.w - nu.a - nu.b * c.u, j: Math.floor(c.v / BANDE) }));
  const devant = cells.filter((c) => c.face === 0);
  const cols = Math.ceil(L / COL);
  const col = (u: number) => Math.min(cols - 1, Math.max(0, Math.floor(u / COL)));

  /* Où se tient la face de chaque colonne, entre 10 et 90 cm du sol, si elle en couvre trois bandes. */
  const par = Array.from({ length: cols }, () => [] as typeof devant);
  for (const c of devant) if (c.j >= 1 && c.j <= 8 && c.w > 0.045 && c.w < 0.3) par[col(c.u)].push(c);
  const face = par.map((cs) => {
    const bandes = new Map<number, number>();
    for (const c of cs) bandes.set(c.j, (bandes.get(c.j) ?? 0) + c.n);
    return [...bandes.values()].filter((n) => n >= 2).length < 3 ? NaN : mediane(cs.flatMap((c) => Array.from({ length: c.n }, () => c.w)));
  });
  /* Les colonnes qui se suivent dans un même plan ; un pied de bureau, une fente les séparent de douze centimètres au plus. */
  const suites: { i: number; f: number; w: number[] }[] = [];
  face.forEach((w, k) => {
    if (Number.isNaN(w)) return;
    const s = suites[suites.length - 1];
    if (s && k - s.f <= 4 && Math.abs(w - mediane(s.w.slice(-8))) < 0.035) { s.f = k; s.w.push(w); } else suites.push({ i: k, f: k, w: [w] });
  });

  const out: Lu[] = [];
  for (const s of suites) {
    const large = (s.f - s.i + 1) * COL;
    if (large < RADIATEUR.largeurMin - COL) continue;
    const w0 = mediane(s.w);
    const enFace = (c: { w: number }) => Math.abs(c.w - w0) < 0.045;
    const ici = devant.filter((c) => c.u > s.i * COL - 0.04 && c.u < (s.f + 1) * COL + 0.04);
    const sien = ici.filter((c) => c.j >= 1 && c.j <= 8 && enFace(c));
    // Ses bords : là où sa face commence, un point sur cent mis à part.
    const us = [...sien].sort((p, q) => p.u - q.u);
    const total = pese(us);
    let [de, a, reste] = [us[0].u, us[us.length - 1].u, total * 0.01];
    for (const c of us) if ((reste -= c.n) < 0) { de = c.u; break; }
    reste = total * 0.01;
    for (let k = us.length - 1; k >= 0; k--) if ((reste -= us[k].n) < 0) { a = us[k].u; break; }
    de = Math.max(0, de - 0.01);
    a = Math.min(L, a + 0.01);
    /*
      SON BAS ET SON HAUT, PLUS FINS QUE LES BANDES : la mémoire du natif se remplit
      partout autant, une bande à moitié pleine est une face qui s'arrête au milieu.
    */
    const milieu = ici.filter((c) => c.u > de + 0.04 && c.u < a - 0.04);
    const bande = Array.from({ length: BANDES }, (_, j) => pese(milieu.filter((c) => c.j === j && enFace(c))));
    const pleine = mediane(bande.slice(1, 9).filter((n) => n > 0).sort((p, q) => q - p).slice(0, 4));
    const part = bande.map((n) => Math.min(1, n / pleine));
    let [j0, j1] = [part.findIndex((x, j) => j >= 1 && x > 0.6), 0];
    if (j0 < 0) continue;
    j1 = j0;
    while (j1 + 1 < BANDES && part[j1 + 1] > 0.6) j1++;
    const bas = j0 * BANDE - (j0 > 0 && part[j0 - 1] > 0.12 ? part[j0 - 1] * BANDE : 0);
    const haut = (j1 + 1) * BANDE + (j1 + 1 < BANDES && part[j1 + 1] > 0.12 ? part[j1 + 1] * BANDE : 0);
    // Au millimètre : le reste est du bruit de calcul.
    const [d, f, b, h, w] = [de, a, bas, haut, sien.reduce((t, c) => t + c.w * c.n, 0) / total].map((x) => Math.round(x * 1000) / 1000);
    const lu: Lu = { de: d, a: f, bas: b, haut: h, avance: w };
    const raison = juger(lu, { cells, milieu, part, pleine, L, meubles });
    if (raison !== 'rien') out.push(raison ? { ...lu, raison } : lu);
  }
  return out;
}

type Vue = CelluleDeMur & { j: number };
interface Autour { cells: Vue[]; milieu: Vue[]; part: number[]; pleine: number; L: number; meubles: readonly Zone[] }

/** Pourquoi ce n'en est pas un ; `rien` : trop loin d'un radiateur pour en garder trace. */
function juger(r: Lu, { cells, milieu, part, pleine, L, meubles }: Autour): Raison | 'rien' | undefined {
  const [large, hauteur] = [r.a - r.de, r.haut - r.bas];
  const R = RADIATEUR;
  if (r.avance < R.avanceMin || r.avance > 0.3 || large < R.largeurMin || hauteur < R.hautMin) return 'rien';
  // Un rideau, une armoire, une porte ouverte montent.
  if (r.haut > R.sommetMax || hauteur > R.hautMax || large > R.largeurMax) return 'monte';
  const dessus = Math.ceil(r.haut / BANDE + 0.2);
  const monte = part.slice(dessus + 1).filter((x) => x > 0.15).length;
  if (monte > 0) return 'monte';
  if (r.bas < R.basMin) return 'auSol';
  if (r.bas > R.basMax) return 'haut';
  if (r.avance > R.avanceMax) return 'epais';

  /* ACCROCHÉ : sous lui, le mur ou le vide, et le bas du mur se voit à côté. */
  const col = (u: number) => Math.floor(u / COL);
  const nu = (c: Vue) => Math.abs(c.w) < 0.035;
  const dessous = pese(milieu.filter((c) => c.j === 0 && c.w > -0.05 && c.w < r.avance - 0.035));
  const cote = (sens: 1 | -1, garde: (c: Vue) => boolean) => {
    const u = sens > 0 ? r.a : r.de;
    return cells.filter((c) => (c.u - u) * sens > 0.03 && (c.u - u) * sens < 0.2 && garde(c));
  };
  const parBande = (n: number, largeur: number) => n / ((pleine * largeur) / Math.max(0.1, large - 0.08));
  const pied = Math.max(...([1, -1] as const).map((s) => parBande(pese(cote(s, (c) => c.j === 0 && c.face === 0 && c.w < 0.045)), 0.17)));
  if (parBande(dessous, large - 0.08) < 0.05 && pied < 0.4) return 'basPasVu';

  /*
    À CÔTÉ : le mur nu, l'angle, ou quelque chose devant. Le mur nu d'un côté au moins, et
    jamais rien : là où l'on n'a rien vu, il continue peut-être, et sa largeur serait inventée.
  */
  const dedans = (c: Vue) => c.v > r.bas + 0.05 && c.v < r.haut - 0.05;
  const bandesDedans = Math.max(1, (r.haut - r.bas - 0.1) / BANDE);
  const bords = ([-1, 1] as const).map((s) => {
    if (s < 0 ? r.de < 0.12 : r.a > L - 0.12) return 'angle';
    if (parBande(pese(cote(s, (c) => dedans(c) && c.face === 0 && nu(c))), 0.17) / bandesDedans > 0.35) return 'mur';
    return parBande(pese(cote(s, (c) => dedans(c) && c.face === 0)), 0.17) / bandesDedans > 0.15 ? 'cache' : 'vide';
  });
  if (!bords.includes('mur') || bords.includes('vide')) return 'bordPasVu';

  /*
    AU-DESSUS : le mur nu, vu juste au-dessus de lui (sous une fenêtre, l'allège dépasse) ;
    sous un plateau de bureau on n'en voit rien, et sa hauteur serait inventée.
  */
  const vues = new Set(milieu.filter((c) => c.face === 0 && c.v > r.haut && c.v < r.haut + 0.15 && Math.abs(c.w) < 0.05).map((c) => col(c.u)));
  if (vues.size < 0.5 * Math.floor((large - 0.08) / COL)) return 'hautPasVu';
  const auRas = pese(cells.filter((c) => c.face === 0 && c.u > r.de + 0.04 && c.u < r.a - 0.04 && c.v > r.haut + 0.02 && c.v < r.haut + 0.2 && c.w > 0.04 && c.w < 0.32));
  if (auRas > 0.2 * 2 * pleine) return 'monte';
  const surLui = milieu.filter((c) => c.j > dessus && c.v < 1.65);
  if (pese(surLui.filter((c) => c.w > 0.05 && c.w < 0.5)) > 0.08 * pleine * (16 - dessus)) return 'monte';

  /* UNE FACE DROITE, D'APLOMB : une planche appuyée penche. */
  const sien = milieu.filter((c) => dedans(c) && Math.abs(c.w - r.avance) < 0.045);
  const pente = (x: (c: Vue) => number) => {
    const n = pese(sien);
    const [mx, mw] = [sien.reduce((t, c) => t + x(c) * c.n, 0) / n, sien.reduce((t, c) => t + c.w * c.n, 0) / n];
    const sxx = sien.reduce((t, c) => t + c.n * (x(c) - mx) ** 2, 0);
    return sien.reduce((t, c) => t + c.n * (x(c) - mx) * (c.w - mw), 0) / sxx;
  };
  if (Math.abs(pente((c) => c.v)) > 0.05 || Math.abs(pente((c) => c.u)) > 0.05) return 'penche';

  /*
    PLANE COMME LE MUR : un tissu ondule. Le mur nu, vu par le même scan à la même hauteur, dit ce que le
    bruit seul fait d'un plan ; trois millimètres restent permis à la tôle et aux fentes.
  */
  const ondes = (cs: Vue[]) => {
    const cols = new Map<number, { n: number; w: number }>();
    for (const c of cs) {
      const k = cols.get(col(c.u)) ?? { n: 0, w: 0 };
      cols.set(col(c.u), { n: k.n + c.n, w: k.w + c.w * c.n });
    }
    const m = [...cols.values()].filter((k) => k.n >= 6).map((k) => k.w / k.n);
    const milieuDe = m.reduce((t, w) => t + w, 0) / m.length;
    return m.length < 4 ? NaN : Math.sqrt(m.reduce((t, w) => t + (w - milieuDe) ** 2, 0) / m.length);
  };
  const mur = ondes(cells.filter((c) => c.face === 0 && nu(c) && dedans(c) && (c.u < r.de - 0.05 || c.u > r.a + 0.05)));
  if (ondes(milieu.filter((c) => dedans(c) && c.w > 0.04 && c.w < 0.32)) > Math.max(0.003, 2 * (mur || 0))) return 'ondule';

  /* DEVANT LUI : un lit, un canapé, une commode le cachent, ou c'est leur dos qu'on voit. */
  const cachees = new Set(cells.filter((c) => c.u > r.de && c.u < r.a && dedans(c) && c.w > r.avance + 0.1).map((c) => Math.floor(c.u / COL)));
  if (cachees.size > 0.35 * Math.ceil(large / COL)) return 'cache';
  const commun = (z: Zone) => Math.min(z.a, r.a) - Math.max(z.de, r.de);
  if (meubles.some((z) => commun(z) > 0.2 * large && z.bas < r.haut - 0.1 && z.haut > r.bas + 0.1)) return 'meuble';
  return undefined;
}

/** Un meuble, le long d'un mur : `null` s'il n'est pas contre lui. */
function contre(d: DevantDeMur, sol: number, { transform: t, width: w, height: h, depth: p }: ObjectData): Zone | null {
  const [cx, cz, ux, uz] = d.place!;
  const [dx, dz] = [t[12] - cx, t[14] - cz];
  const demi = (ex: number, ez: number) => (Math.abs(t[0] * ex + t[2] * ez) * w + Math.abs(t[8] * ex + t[10] * ez) * p) / 2;
  if (Math.abs(dz * ux - dx * uz) - demi(-uz, ux) > 0.15) return null;
  const [u, e] = [dx * ux + dz * uz + d.longueur / 2, demi(ux, uz)];
  return u + e < 0 || u - e > d.longueur ? null : { de: u - e, a: u + e, bas: t[13] - h / 2 - sol, haut: t[13] + h / 2 - sol };
}

/** Une table, une chaise se mettent devant un radiateur ; le reste, RoomPlan l'a reconnu, et c'est lui. */
const DEVANT = /table|chair|television/i;

/** LE RELEVÉ, SES RADIATEURS LUS : ils rejoignent les meubles de RoomPlan, et `radiateurs` dit ce qu'on a écarté. */
export function avecLesRadiateursLus<R extends ScanResult>(r: R): R {
  if (!r.devants?.length) return r;
  const pieces: { surfaces?: SurfaceData[]; objects?: ObjectData[] }[] = r.rooms?.length ? r.rooms : [r];
  const surfaces = pieces.flatMap((x) => x.surfaces ?? []);
  const objets = pieces.flatMap((x) => x.objects ?? []);
  const radiateurs: RadiateurLu[] = [];
  const poses: ObjectData[] = [];
  for (const d of r.devants) {
    const mur = surfaces.find((s) => s.id === d.id);
    if (!d.place || !mur?.transform) continue;
    const sol = mur.transform[13] - mur.height / 2;
    const meubles = objets.flatMap((o) => (DEVANT.test(o.category) ? [] : contre(d, sol, o) ?? []));
    lireLesRadiateurs(deplier(d.cases), d.longueur, meubles).forEach((lu, k) => {
      radiateurs.push({ mur: d.id, ...lu });
      if (!lu.raison) poses.push(objet(d, sol, lu, k));
    });
  }
  if (radiateurs.length === 0) return r;
  if (poses.length === 0) return { ...r, radiateurs };
  if (r.rooms?.length) return { ...r, radiateurs, rooms: r.rooms.map((x, i) => (i ? x : { ...x, objects: [...(x.objects ?? []), ...poses] })) };
  return { ...r, radiateurs, objects: [...(r.objects ?? []), ...poses] };
}

/** Le radiateur du catalogue, à sa place, à sa taille, dos au mur. */
function objet(d: DevantDeMur, sol: number, r: Lu, k: number): ObjectData {
  const [cx, cz, ux, uz] = d.place!;
  // Vers la pièce ; le dos d'un meuble regarde le mur (`+z` local), voir `contreLeMurLePlusProche`.
  const n = { x: -uz * d.cote, z: ux * d.cote };
  const u = (r.de + r.a) / 2 - d.longueur / 2;
  return {
    // L'identifiant de son mur, marqué : c'est du relevé (`duReleve`), et le même si l'on relit.
    id: `${d.id.slice(0, 9)}${(0xad00 + k).toString(16)}${d.id.slice(13)}`,
    category: 'radiateur', modele: 'radiateur', confidence: 'high',
    width: r.a - r.de, height: r.haut - r.bas, depth: r.avance,
    transform: [-n.z, 0, n.x, 0, 0, 1, 0, 0, -n.x, 0, -n.z, 0, cx + ux * u + (n.x * r.avance) / 2, sol + (r.bas + r.haut) / 2, cz + uz * u + (n.z * r.avance) / 2, 1],
  };
}
