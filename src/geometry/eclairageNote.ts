/**
 * JUGER — troisième temps de l'éclairagiste (voir `propositionsLumiere`).
 *
 * Une idée reçoit une note faite de CRITÈRES NOMMÉS, de 0 à 1, et de leurs
 * poids. Un seul défaut grave l'élimine, quel que soit le reste : un spot dans
 * les yeux de celui qui dort, une partie de la pièce dans le noir, deux lampes
 * l'une dans l'autre. Aucune idée n'a de prime : la première est celle qui
 * éclaire le mieux ce qu'on fait ici, avec le moins de points, d'aplomb.
 *
 * La lumière s'additionne : on calcule une fois ce que chaque point envoie à
 * chaque endroit de la pièce, et juger une idée n'est plus qu'une somme.
 */
import { pointInPolygon } from './appearance';
import { presque, type CoucheDeLumiere } from './eclairageCouches';
import { aireDe, borne, dansLesYeux, dist, larg, milieu, prof, type Lecture, type P } from './eclairagePiece';
import type { Pt } from './floorplan';
import { empriseDe, fluxDe, type StyleDeLuminaire } from './luminaires';
import * as R from './reperesLumiere';

export type Critere = 'lumiere' | 'taches' | 'uniformite' | 'regularite' | 'symetrie' | 'alignement' | 'eblouissement' | 'sobriete' | 'convenance';
export const POIDS: Record<Critere, number> = { lumiere: 20, taches: 20, uniformite: 8, regularite: 10, symetrie: 8, alignement: 9, eblouissement: 7, sobriete: 14, convenance: 16 };

export interface Jugement {
  note: number;
  criteres: Record<Critere, number>;
  /** Le défaut qui élimine, en clair. */
  grave: string | null;
  lux: number;
  creux: number;
  /** L'intensité retenue : ce qui dépasse le besoin se baisse. */
  fort: number;
  /** Agréable, mais une lampe d'appoint la complétera. */
  douce: boolean;
}

/** Les lumens d'un point : un ruban se compte sur tout son tracé. */
function fluxDuPoint(p: P): number {
  const t = p.trace ? (p.ferme ? [...p.trace, p.trace[0]] : p.trace) : [];
  return fluxDe(p.luminaire, t.slice(1).reduce((s, q, i) => s + dist(q, t[i]), 0) || 1);
}

export interface Lumiere {
  /** Ce qu'un point envoie à chaque endroit, puis à chaque cible ; la dernière case : ce qu'il donne aux murs. */
  de: (p: P) => Float64Array;
  somme: (ps: P[]) => Float64Array;
  /** Les parties de la pièce : les endroits de chacune. */
  parties: number[][];
  endroits: number;
  /** Où commencent les cibles de chaque besoin. */
  cibles: number[];
  total: number;
  /** De l'endroit le plus oublié à la lampe la plus proche (m). */
  loin: (ps: P[]) => number;
}

export function lumiereDe(l: Lecture): Lumiere {
  const xs = l.contour.map((p) => p.x);
  const zs = l.contour.map((p) => p.z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const pas = Math.max(0.35, Math.sqrt(l.aire / 48));
  const lieux: Pt[] = [];
  const [nx, nz] = [Math.max(1, Math.round((x1 - x0) / pas)), Math.max(1, Math.round((z1 - z0) / pas))];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const q = { x: x0 + ((x1 - x0) * (i + 0.5)) / nx, z: z0 + ((z1 - z0) * (j + 0.5)) / nz };
    // Là où l'on ne tient pas debout, là où il y a une armoire : on n'y a pas besoin de lumière.
    if (pointInPolygon(q, l.contour) && !l.hauts.some((m) => pointInPolygon(q, m.coins)) && (!l.enPente || l.hauteurEn(q) > 1.6)) lieux.push(q);
  }
  if (lieux.length === 0) lieux.push(milieu(l.Z));
  const endroits = lieux.length;
  const parties = l.zones.filter((z, i) => i === 0 || aireDe(z) >= 1.2).map((z) => lieux.flatMap((q, i) => (q.x >= z.x0 && q.x <= z.x1 && q.z >= z.z0 && q.z <= z.z1 ? [i] : []))).filter((p) => p.length > 1);
  const cibles: number[] = [];
  for (const b of l.besoins) {
    cibles.push(lieux.length);
    lieux.push(...b.cibles);
  }
  const total = lieux.length;
  const cache = new Map<string, Float64Array>();
  const de = (p: P): Float64Array => {
    const lum = p.luminaire;
    const cle = `${lum.modele}${lum.taille ?? ''}${lum.descente ?? ''}${p.at.x.toFixed(2)},${p.at.z.toFixed(2)}`;
    const vu = cache.get(cle);
    if (vu) return vu;
    const E = new Float64Array(total + 1);
    const flux = fluxDuPoint(p);
    const f = p.modele.faisceau;
    const decor = p.kind === 'led' && p.ferme;
    E[total] = flux * (decor ? 0.55 : f >= 180 ? 0.4 : 0.2);
    if (!decor) {
      const h = Math.max(0.35, (p.mur ? p.mur.hauteur : l.H - (lum.descente ?? 0)) - R.PLAN_UTILE);
      const n = f >= 180 ? 0 : Math.log(0.5) / Math.log(Math.cos((Math.min(f, 150) * Math.PI) / 360));
      const t = lum.taille ?? 0;
      const bouts = p.trace ? [0, 0.25, 0.5, 0.75, 1].map((k) => ({ x: p.trace![0].x + (p.trace![1].x - p.trace![0].x) * k, z: p.trace![0].z + (p.trace![1].z - p.trace![0].z) * k }))
        : lum.angle !== undefined && t >= 0.9 ? [-0.35, 0, 0.35].map((k) => ({ x: p.at.x + Math.cos(lum.angle!) * t * k, z: p.at.z + Math.sin(lum.angle!) * t * k })) : [p.at];
      const I0 = (n === 0 ? flux / (4 * Math.PI) : (flux * (n + 1)) / (2 * Math.PI)) / bouts.length;
      for (const at of bouts) for (let i = 0; i < total; i++) {
        const d2 = (at.x - lieux[i].x) ** 2 + (at.z - lieux[i].z) ** 2 + h * h;
        const c = h / Math.sqrt(d2);
        E[i] += (I0 * (n === 0 ? 1 : Math.pow(c, n)) * c) / d2;
      }
    }
    cache.set(cle, E);
    return E;
  };
  const somme = (ps: P[]) => {
    const E = new Float64Array(total + 1);
    for (const p of ps) { const e = de(p); for (let i = 0; i <= total; i++) E[i] += e[i]; }
    return E;
  };
  const loin = (ps: P[]) => {
    const bouts = ps.flatMap((p) => (p.trace ? [...p.trace, ...p.trace.map((a, i) => { const b = p.trace![(i + 1) % p.trace!.length]; return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; })] : [p.at]));
    let pire = 0;
    for (let i = 0; i < endroits; i++) pire = Math.max(pire, bouts.reduce((m, q) => Math.min(m, dist(q, lieux[i])), Infinity));
    // La grille est large : les angles se mesurent aussi, à un demi-mètre près.
    for (const c of l.contour) pire = Math.max(pire, bouts.reduce((m, q) => Math.min(m, dist(q, c)), Infinity) - 0.4);
    return pire;
  };
  return { de, somme, parties, endroits, cibles, total, loin };
}

/** Deux points se gênent-ils ? Un spot à 40 cm d'une suspension éclaire son abat-jour. */
export function tropPres(a: P, b: P): boolean {
  if (a.ferme || b.ferme || a.mur || b.mur) return false;
  // Une barre, un rail, un trait : la distance se prend à toute sa longueur.
  const au = (long: P, p: Pt) => {
    const [A, B] = long.trace ?? [long.at, long.at];
    if (long.trace) {
      const L2 = dist(A, B) ** 2 || 1;
      const k = borne(((p.x - A.x) * (B.x - A.x) + (p.z - A.z) * (B.z - A.z)) / L2, 0, 1);
      return Math.hypot(p.x - A.x - k * (B.x - A.x), p.z - A.z - k * (B.z - A.z));
    }
    const t = long.luminaire.angle ?? 0;
    const demi = long.modele.long ? empriseDe(long.luminaire).long / 2 : 0;
    const v = { x: p.x - long.at.x, z: p.z - long.at.z };
    const k = borne(v.x * Math.cos(t) + v.z * Math.sin(t), -demi, demi);
    return Math.hypot(v.x - k * Math.cos(t), v.z - k * Math.sin(t));
  };
  const rayon = (p: P) => (p.kind === 'spot' ? 0.32 : p.modele.long || p.trace ? 0.45 : empriseDe(p.luminaire).long / 2 + 0.4);
  return Math.min(au(a, b.trace ? milieuDe(b) : b.at), au(b, a.trace ? milieuDe(a) : a.at)) < rayon(a) + rayon(b);
}
const milieuDe = (p: P): Pt => ({ x: (p.trace![0].x + p.trace![1].x) / 2, z: (p.trace![0].z + p.trace![1].z) / 2 });

/** Ce que les gens attendent d'une pièce : un point qu'on regarde au salon, une lumière franche au garage. */
function convenance(l: Lecture, cs: CoucheDeLumiere[], style?: StyleDeLuminaire): number {
  const u = l.piece.usage;
  const a = (f: (c: CoucheDeLumiere) => boolean) => cs.some(f);
  const pend = a((c) => c.points.some((p) => p.kind === 'dcl' && !!p.modele.descente));
  const S = cs.find((c) => c.genre === 'S');
  const V = cs.find((c) => c.genre === 'V');
  const A = cs.find((c) => c.genre === 'A');
  let v = 0.8;
  if (u === 'sejour' || u === 'chambre') v = pend ? 1 : a((c) => c.genre === 'T' && c.besoin!.poids > 0.5) ? 0.9 : V ? 0.72 : S ? 0.62 : 0.5;
  if (u === 'bureau') v = pend ? 0.9 : S || V?.famille === 'trait' ? 0.95 : 0.8;
  if (u === 'cuisine') v = a((c) => c.genre === 'T') ? 1 : S ? 0.74 : 0.62;
  if (u === 'autre') v = V?.famille === 'rail' ? 0.65 : V && !pend ? 1 : S ? 0.92 : 0.6;
  // Une cave, un garage : on y passe, on y cherche. Une ou deux bonnes lampes, pas un plafond de salon.
  if (u === 'autre' && /cave|cellier|garage|buanderie|local|technique|placard|cabanon|d[ée]barras/i.test(l.piece.nom ?? '')) v -= Math.min(0.4, 0.09 * Math.max(0, cs.reduce((t, c) => t + c.points.length, 0) - Math.max(2, l.aire / 6)));
  if (u === 'wc') v = V && !S && !A ? 1 : S && !V ? 0.88 : 0.55;
  if (u === 'circulation') v = V?.famille === 'rail' ? 0.55 : S?.famille === 'ligne' && !V ? 1 : V ? 0.85 : A && !S ? 0.8 : 0.75;
  if (u === 'sdb') v = V?.famille === 'trait' ? 0.75 : A ? 0.8 : 0.95;
  if (S?.famille === 'paires') v -= l.enfant ? 0.3 : 0.14;
  if (S?.famille === 'angles' && !V && cs.length === 1) v -= 0.12;
  if (S?.famille === 'pourtour') v -= V || cs.length > 1 ? 0.06 : 0.2;
  if (A?.famille === 'corniche') v -= u === 'chambre' || u === 'sejour' ? 0.1 : 0.25; // du plâtre à faire
  if (A?.famille === 'appliques' && u !== 'exterieur' && u !== 'circulation') v -= l.enPente ? 0 : 0.12;
  if (V?.famille === 'centre' && V.cle.startsWith('V:plafonnier') && (u === 'sejour' || u === 'chambre') && l.H - R.PASSAGE >= 0.35) v -= 0.12;
  // Deux points qu'on regarde se disputent l'œil ; trois familles, c'est un magasin.
  // Trop de sortes de lumières : ce n'est plus une idée, c'est un magasin.
  const sortes = new Set(cs.map((c) => (c.genre === 'T' ? c.famille : c.genre))).size;
  if (sortes > 2) v -= 0.1 * (sortes - 2);
  if (S && V && A) v -= 0.1;
  const gout: Partial<Record<StyleDeLuminaire, (c: CoucheDeLumiere) => boolean>> = {
    industriel: (c) => c.famille === 'rail' || /barre|:[23]$/.test(c.cle), chic: (c) => /corniche|pourtour|lavage|chevets/.test(c.famille), epure: (c) => /trame|lignes?$|paires|trait/.test(c.famille), naturel: (c) => pend && c.genre !== 'S',
  };
  if (style && gout[style] && a(gout[style]!)) v += 0.08;
  return borne(v, 0, 1);
}

export interface Idee {
  couches: CoucheDeLumiere[];
  points: P[];
  /** Ce que ses couches donnent, déjà additionné. */
  E: Float64Array;
}

/** Au-delà, une lampe n'éclaire plus personne (m). */
const PORTEE = 3.8;
const DOUCES = ['sejour', 'chambre'];

/** D'ABORD LE GROS : la lumière, les tâches, le nombre de points. Rend `null` si c'est éliminé. */
export function premierTri(l: Lecture, lum: Lumiere, i: Idee): Pick<Jugement, 'criteres' | 'grave' | 'lux' | 'creux' | 'fort' | 'douce'> & { partiel: number; /** Écartée de peu : un peu sombre, rien de plus. */ faible: boolean } {
  const c = {} as Record<Critere, number>;
  const E = i.E;
  const u = l.piece.usage;
  let faible = false;
  const diffus = E[lum.total] / (l.aire * 1.6);
  let s = 0;
  for (let k = 0; k < lum.endroits; k++) s += E[k];
  const plein = s / lum.endroits + diffus;
  // L'intensité : ce qui dépasse le besoin se baisse, sans descendre sous la moitié.
  const fort = plein > l.lux * 1.6 ? borne(Math.round(((l.lux * 1.4) / plein) * 10) / 10, 0.5, 1) : 1;
  const lux = plein * fort;
  const tri = Array.from(E.subarray(0, lum.endroits)).sort((a, b) => a - b);
  const creux = plein > 0 ? (tri[Math.floor(lum.endroits * 0.1)] + diffus) / plein : 0;
  const vus = i.points.some((p) => p.kind === 'spot' || (p.kind === 'led' && !p.ferme));
  const corniche = i.points.some((p) => p.ferme);
  const seul = !vus && !corniche && !['cuisine', 'bureau'].includes(u);
  const r = lux / l.lux;
  let grave: string | null = null;
  if (u !== 'exterieur') {
    const mini = seul ? ((DOUCES.includes(u) || u === 'circulation') && l.aire < 25 ? 0.09 : 0.2) : DOUCES.includes(u) ? 0.33 : 0.4;
    if (r < mini) { grave = `${Math.round(lux)} lux pour ${l.lux}`; faible = r > mini * 0.6 && creux > 0.12; }
    else if (creux < (seul || (l.aire < 8 && i.couches.some((x) => (x.besoin?.poids ?? 0) >= 1 && x.genre === 'T')) ? 0.17 : 0.25)) { grave = `trop d’ombre (${creux.toFixed(2)})`; faible = creux > 0.12; }
    else if (r > 5) grave = 'bien trop de lumière';
    else if (i.points.length > 5 + l.aire) grave = 'trop de lampes';
    // Une branche dans le noir : la moyenne ne le dit pas, chaque partie le dit.
    if ((!grave || faible) && lum.parties.length > 1) {
      for (const p of lum.parties) {
        const m = p.reduce((t, k) => t + E[k], 0) / p.length + diffus;
        if (m < plein * 0.42) { grave = 'une partie de la pièce reste noire'; faible = false; }
      }
    }
  }
  const voulu = DOUCES.includes(u) ? 0.75 : u === 'exterieur' ? 0.2 : 0.9;
  c.lumiere = r >= voulu ? 1 - borne((r - 2.4) / 3, 0, 0.5) : Math.pow(borne(r / voulu, 0, 1), 0.8);
  c.uniformite = borne((creux - 0.2) / 0.4, 0, 1);
  // Chaque activité : sa lumière à elle, sinon ce qui lui en arrive.
  let poids = 0;
  let servi = 0;
  l.besoins.forEach((b, k) => {
    const n = b.cibles.length;
    let e = 0;
    for (let j = 0; j < n; j++) e += E[lum.cibles[k] + j];
    const a = borne(((e / n + diffus) * fort) / b.lux, 0, 1);
    const dediee = i.couches.find((x) => x.besoin === b || x.sert?.has(b));
    poids += b.poids;
    servi += b.poids * (dediee ? dediee.soin * (0.6 + 0.4 * a) : 0.55 * a);
  });
  c.taches = poids ? servi / poids : 0.85;
  const max = R.ecartMax(l.H);
  const paires = i.couches.some((x) => x.famille === 'paires');
  const n = i.points.reduce((t, p) => t + (p.kind === 'spot' ? (paires ? 0.62 : 1) : p.ferme ? 4 : p.mur ? 0.8 : 1), 0); // une corniche se maçonne : elle compte pour quatre points
  const ref = Math.max(1, (l.aire * 0.72 * (DOUCES.includes(u) ? 0.85 : 1)) / (max * max)) + l.besoins.reduce((t, b) => t + Math.min(b.poids, 1) * (b.quoi === 'cuisiner' || b.quoi === 'habiller' ? 2 : 1.4), 0);
  c.sobriete = borne(1 - Math.max(0, n / ref - 1) * 0.75, 0, 1);
  c.convenance = convenance(l, i.couches, l.style);
  const partiel = (['lumiere', 'uniformite', 'taches', 'sobriete', 'convenance'] as const).reduce((t, k) => t + c[k] * POIDS[k], 0);
  return { criteres: c, grave, faible, lux, creux, fort, douce: seul && lux < l.lux * 0.45, partiel };
}

/** PUIS LE FIN : l'aplomb, les alignements, ce qu'on a dans les yeux. */
export function juger(l: Lecture, lum: Lumiere, i: Idee, g: ReturnType<typeof premierTri>): Jugement {
  const c = g.criteres;
  let grave = g.grave;
  const reguliers = i.couches.filter((x) => x.genre === 'S' || x.genre === 'V' || x.genre === 'A');
  c.regularite = reguliers.length ? reguliers.reduce((t, x) => t + x.soin * Math.min(1, i.points.filter((p) => x.points.includes(p)).length / x.points.length + 0.35), 0) / reguliers.length : 0.9;
  c.regularite = Math.min(1, c.regularite);

  // ---- l'aplomb, partie par partie : chaque point a son vis-à-vis de l'autre côté d'un axe.
  const libres = i.points.filter((p) => !p.mur && !p.trace && !i.couches.some((x) => x.genre === 'T' && x.points.includes(p)));
  let [rend, compte] = [0, 0];
  for (const z of l.biais ? [] : l.zones) {
    const ici = libres.filter((p) => p.at.x > z.x0 - 0.05 && p.at.x < z.x1 + 0.05 && p.at.z > z.z0 - 0.05 && p.at.z < z.z1 + 0.05).map((p) => p.at);
    if (!ici.length) continue;
    const m = milieu(z);
    const selon = (cle: 'x' | 'z') => {
      const vs = [m[cle], ...l.axes.filter((a) => a.cle === cle && Math.abs(a.v - m[cle]) < 1.2).map((a) => a.v)];
      const autre = cle === 'x' ? 'z' : 'x';
      let mieux = 0;
      for (let k = 0; k < vs.length && mieux < 0.95; k++) {
        let n = 0;
        for (const p of ici) for (const q of ici) if (Math.abs(p[cle] + q[cle] - 2 * vs[k]) < 0.06 && Math.abs(p[autre] - q[autre]) < 0.06) { n += 1; break; }
        mieux = Math.max(mieux, (n / ici.length) * (k ? 0.95 : 1));
      }
      return mieux;
    };
    rend += ici.length * (selon('x') + selon('z')) / 2;
    compte += ici.length;
  }
  c.symetrie = compte ? rend / compte : 0.85;

  // ---- presque aligné : deux couches qui se ratent de dix centimètres.
  let [rate, vus] = [0, 0];
  const plafond = i.points.filter((p) => !p.mur && !p.trace);
  const couche = new Map(i.couches.flatMap((x) => x.points.map((p) => [p, x] as const)));
  for (const p of plafond) {
    const k = couche.get(p);
    if (k?.genre === 'S') continue;
    const autres = plafond.filter((q) => couche.get(q) !== k && dist(p.at, q.at) < 3.2);
    if (!autres.length) continue;
    for (const cle of ['x', 'z'] as const) {
      rate += presque(Math.min(...autres.map((q) => Math.abs(q.at[cle] - p.at[cle]))));
      vus += 1;
    }
  }
  for (const p of libres) for (const a of l.axes) {
    if (a.force < 0.8 || (p.at[a.cle === 'x' ? 'z' : 'x'] - a.de) * (p.at[a.cle === 'x' ? 'z' : 'x'] - a.a) > 0) continue;
    const e = Math.min(...libres.map((q) => Math.abs(q.at[a.cle] - a.v)));
    const sym = libres.some((q) => Math.abs(q.at[a.cle] + p.at[a.cle] - 2 * a.v) < 0.05);
    rate += sym ? 0 : presque(e) * 0.5;
    vus += 0.5;
  }
  c.alignement = vus ? 1 - rate / vus : 1;

  // ---- aucun bout oublié : de partout, une lampe à moins de quatre mètres et demi.
  if (l.piece.usage !== 'exterieur' && lum.loin(i.points) > PORTEE) grave = grave ?? 'un bout de la pièce sans lampe';

  // ---- dans les yeux.
  let gene = 0;
  for (const p of i.points) {
    if (p.kind !== 'spot') continue;
    const ou = dansLesYeux(l, p.at);
    if (ou === 'lit' && l.piece.usage === 'chambre') grave = grave ?? 'un spot dans les yeux';
    gene += ou === 'lit' ? 0.5 : ou === 'canape' ? 0.22 : 0;
  }
  c.eblouissement = borne(1 - gene, 0, 1);
  const total = Object.values(POIDS).reduce((a, b) => a + b, 0);
  const note = (Object.keys(POIDS) as Critere[]).reduce((t, k) => t + c[k] * POIDS[k], 0) / total;
  return { note: borne(Math.round(note * 100), 1, 100), criteres: c, grave, lux: Math.round(g.lux), creux: Math.round(g.creux * 100) / 100, fort: g.fort, douce: g.douce };
}

/** De quoi éclairer toute la pièce ? Une ambiance seule n'est pas un éclairage. */
export const eclaireLaPiece = (l: Lecture, cs: CoucheDeLumiere[]): boolean =>
  cs.some((c) => c.genre === 'S' || c.genre === 'V') || cs.some((c) => c.famille === 'appliques') || (cs.length > 0 && Math.min(larg(l.Z), prof(l.Z)) < 2.6 && cs.some((c) => c.genre === 'T' && c.points.some((p) => !p.mur)));
