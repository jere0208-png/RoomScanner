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
 * 15 cm du mur, support compris ; un meuble à chaussures commence à 17. Accroché
 * à 10 ou 15 cm du sol, 20 au plus, et cinq de plus pour l'erreur de lecture ; de
 * 30 à 90 cm de haut.
 */
export const RADIATEUR = {
  avanceMin: 0.055, avanceMax: 0.15, meubleMin: 0.17, largeurMin: 0.36, largeurMax: 2.6,
  hautMin: 0.28, hautMax: 0.95, basMin: 0.05, basMax: 0.25, sommetMax: 1.1,
  /** Sous une fenêtre : 75 cm de tôle à 10 cm du sol, et l'air chaud passe sous l'appui. Un rideau, un cache y montent. */
  sousFenetre: 0.85, sousAppui: 0.1,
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

/** `meubles` : ce que RoomPlan met contre ce mur ; `fenetres` : les siennes. */
export function lireLesRadiateurs(brutes: readonly CelluleDeMur[], L: number, meubles: readonly Zone[] = [], fenetres: readonly Zone[] = []): Lu[] {
  const nu = nuDuMur(brutes);
  if (!nu) return [];
  const cells = brutes.filter((c) => c.v < BANDES * BANDE).map(({ u, v, w, face, n, seul, moyen }) => ({ u, v, w: w - nu.a - nu.b * u, face, n, seul, moyen, j: Math.floor(v / BANDE) }));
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
    // Ses bords : là où sa face devient dense, à deux centimètres ; un vrai mur a des points égarés bien plus loin.
    const dense = Array.from({ length: Math.ceil(L / 0.02) + 1 }, () => 0);
    for (const c of sien) dense[Math.floor(c.u / 0.02)] += c.n;
    const moitie = mediane(dense.filter((n) => n > 0)) / 2;
    const plein = (k: number) => (dense[k] ?? 0) + (dense[k + 1] ?? 0) >= 2 * moitie;
    const de = Math.max(0, dense.findIndex((_, k) => plein(k) && plein(k + 2)) * 0.02);
    let fin = dense.length - 1;
    while (fin > 2 && !(plein(fin - 1) && plein(fin - 3))) fin--;
    const a = Math.min(L, (fin + 1) * 0.02);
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
    /*
      SON AVANCÉE, AU MILIEU DE TOUS SES POINTS : n'en garder que ceux loin du mur ferait
      d'un tissu de 5 cm qui tremble un panneau de 8.
    */
    const coeur = milieu.filter((c) => c.w > -0.1 && c.w < 0.35 && c.v > bas + 0.05 && c.v < haut - 0.05);
    const avance = mediane(coeur.flatMap((c) => Array.from({ length: c.n }, () => c.w))) ?? w0;
    // Au millimètre : le reste est du bruit de calcul.
    const [d, f, b, h, w] = [de, a, bas, haut, avance].map((x) => Math.round(x * 1000) / 1000);
    const lu: Lu = { de: d, a: f, bas: b, haut: h, avance: w };
    const raison = juger(lu, { cells, milieu, part, pleine, L, meubles, fenetres, tremble: nu.tremble });
    if (raison !== 'rien') out.push(raison ? { ...lu, raison } : lu);
  }
  return out;
}

type Vue = CelluleDeMur & { j: number };
interface Autour { cells: Vue[]; milieu: Vue[]; part: number[]; pleine: number; L: number; meubles: readonly Zone[]; fenetres: readonly Zone[]; tremble: number }

/** Pourquoi ce n'en est pas un ; `rien` : trop loin d'un radiateur pour en garder trace. */
function juger(r: Lu, { cells, milieu, part, pleine, L, meubles, fenetres, tremble }: Autour): Raison | 'rien' | undefined {
  const [large, hauteur] = [r.a - r.de, r.haut - r.bas];
  const R = RADIATEUR;
  if (r.avance < R.avanceMin || r.avance > 0.3 || large < R.largeurMin || hauteur < R.hautMin) return 'rien';
  // Un rideau, une armoire, une porte ouverte montent.
  if (r.haut > R.sommetMax || hauteur > R.hautMax || large > R.largeurMax) return 'monte';
  const sousElle = fenetres.filter((f) => Math.min(f.a, r.a) - Math.max(f.de, r.de) > 0.2 * large);
  if (sousElle.some((f) => r.haut > Math.min(R.sousFenetre, f.bas - R.sousAppui))) return 'monte';
  const dessus = Math.ceil(r.haut / BANDE + 0.2);
  const monte = part.slice(dessus + 1).filter((x) => x > 0.15).length;
  if (monte > 0) return 'monte';
  if (r.bas < R.basMin) return 'auSol';
  if (r.bas > R.basMax) return 'haut';
  /*
    CE QUE TREMBLE LE MUR BORNE CE QU'ON SAIT DE L'AVANCÉE : elle se lit à un tremblement
    et demi près au pire, et plus mince que quatre on ne sait plus ce que c'est.
  */
  if (r.avance > Math.min(R.avanceMax, R.meubleMin - 1.5 * tremble)) return 'epais';
  if (r.avance < 4 * tremble) return 'mince';

  /*
    ACCROCHÉ : sous lui, le mur, en moyenne plus près du mur que de sa face, qui tremble
    aussi. Bas et épais, il le cache à qui le regarde de haut : il faut alors que le pied du
    mur se voie à côté, et que sa face n'aille pas jusqu'au sol, où un meuble posé se voit.
  */
  const col = (u: number) => Math.floor(u / COL);
  const nu = (c: Vue) => Math.abs(c.w) < 0.035;
  const auPied = milieu.filter((c) => c.j === 0 && c.w > -0.06 && c.w < r.avance + 0.06);
  const dessous = pese(auPied.filter((c) => c.w < r.avance / 2));
  const cote = (sens: 1 | -1, garde: (c: Vue) => boolean) => {
    const u = sens > 0 ? r.a : r.de;
    return cells.filter((c) => (c.u - u) * sens > 0.03 && (c.u - u) * sens < 0.2 && garde(c));
  };
  const parBande = (n: number, largeur: number) => n / ((pleine * largeur) / Math.max(0.1, large - 0.08));
  const moyenne = auPied.reduce((t, c) => t + c.w * c.n, 0) / Math.max(1, pese(auPied));
  const vuDessous = parBande(dessous, large - 0.08) >= 0.05;
  const pied = Math.max(...([1, -1] as const).map((s) => parBande(pese(cote(s, (c) => c.j === 0 && c.face === 0 && c.w < 0.045)), 0.17)));
  if (vuDessous ? moyenne > r.avance / 2 : pied < 0.4 || part[0] > 0.25) return 'basPasVu';

  /*
    À CÔTÉ : le mur nu, l'angle, ou un rideau qui passe devant. Le mur nu d'un côté au moins,
    et jamais rien, ni un reste de lui : il continue, et sa largeur serait inventée.
  */
  const dedans = (c: Vue) => c.v > r.bas + 0.05 && c.v < r.haut - 0.05;
  const bandesDedans = Math.max(1, (r.haut - r.bas - 0.1) / BANDE);
  const bords = ([-1, 1] as const).map((s) => {
    if (s < 0 ? r.de < 0.12 : r.a > L - 0.12) return 'angle';
    if (parBande(pese(cote(s, (c) => dedans(c) && c.face === 0 && nu(c))), 0.17) / bandesDedans > 0.35) return 'mur';
    return parBande(pese(cote(s, (c) => dedans(c) && c.w > r.avance + 0.045)), 0.17) / bandesDedans > 0.15 ? 'rideau' : 'vide';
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
    const [cx, cz, ux, uz] = d.place;
    const fenetres = surfaces.flatMap((s) => {
      const t = s.transform;
      if (s.type !== 'window' || !t || Math.abs((t[14] - cz) * ux - (t[12] - cx) * uz) > 0.4 || Math.abs(t[0] * ux + t[2] * uz) < 0.9) return [];
      const u = (t[12] - cx) * ux + (t[14] - cz) * uz + d.longueur / 2;
      return [{ de: u - s.length / 2, a: u + s.length / 2, bas: t[13] - s.height / 2 - sol, haut: t[13] + s.height / 2 - sol }];
    });
    lireLesRadiateurs(deplier(d.cases), d.longueur, meubles, fenetres).forEach((lu, k) => {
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
