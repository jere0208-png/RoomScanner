/**
 * LES RETOURS DE PLACO, LUS DANS LA PROFONDEUR.
 *
 * RoomPlan lisse une gaine, un doublage arrêté, un poteau dans le plan du mur.
 * Le LiDAR, lui, les a vus : le natif rend ce qui se tient devant chaque mur
 * (`devant`, `RoomScanAbords.swift`), et tout se décide ici, donc tout
 * s'éprouve sans iPhone (`tools/epreuves/scenesDesMurs.ts`).
 *
 * Un retour est du MUR : une face plane, du sol au plafond, sans mur nu
 * derrière, des joues franches, vue de deux endroits. Une armoire s'arrête
 * avant le plafond, un rideau ondule, un radiateur laisse voir le mur au-dessus
 * de lui. Dans le doute on ne dessine rien et on ne demande rien : c'est compté.
 */
import type { DevantDeMur, RetourDuMur, ScanResult } from 'react-native-room-scan';
import { dunTrait, type ParEtapes } from './parEtapes';

/** Une case du relevé d'un mur : 2 cm le long, 10 cm de haut, 1 cm de profondeur. */
export interface CelluleDeMur {
  /** Le long du mur depuis son bout `a`, depuis son pied, vers la pièce (m). */
  u: number;
  v: number;
  w: number;
  /** Où regarde la surface : la pièce, l'autre côté, `+u`, `−u`. */
  face: 0 | 1 | 2 | 3;
  /** Combien de points, sept au plus. */
  n: number;
  /** Vue d'un seul endroit ; par des points dont l'iPhone n'était sûr qu'à moitié. */
  seul: boolean;
  moyen: boolean;
}

export interface RetourLu {
  type: 'saillie' | 'refend';
  /** Ses bords le long du mur ; 0 ou la longueur : l'angle de la pièce. */
  de: number;
  a: number;
  /** Ce qu'il avance dans la pièce ; négatif : le mur recule. */
  avance: number;
}

export type RaisonDuRetour =
  /** Un placard jusqu'au plafond a la même forme. */
  | 'placard'
  /** La face ondule, ou n'est pas d'un seul plan. */
  | 'irregulier'
  /** Ses côtés n'ont pas été vus. */
  | 'sansJoue'
  /** Une porte ou une fenêtre est dessus. */
  | 'baie'
  /** RoomPlan y a vu un meuble. */
  | 'meuble'
  /** Étroit, à côté d'une fenêtre : un rideau tiré se range là. Large, au milieu du mur : un rideau fermé. */
  | 'rideau'
  /** Un panneau devant le mur : trop mince pour une gaine de cette largeur, ou son rail continue au-delà de lui. */
  | 'coulissant'
  /** On voit le mur derrière son bord : une porte ouverte contre le mur, un tissu. */
  | 'detache'
  /** Vu d'un seul endroit. */
  | 'unSeulEndroit'
  /** Le haut ou le bas n'a pas été vu. */
  | 'incomplet';

/**
 * UNE FAÇADE COULISSANTE, RECONNUE À SA MÉCANIQUE : des panneaux de même
 * largeur, un devant, un derrière, et le rail qui court au-dessus de tous. Rien
 * d'autre dans une maison n'a ces trois choses à la fois.
 */
export interface FacadeLue {
  de: number;
  a: number;
  /** Où se tient le panneau de devant, et de combien il cache celui de derrière (m). */
  avance: number;
  decalage: number;
  panneaux: number;
}

export interface MurLu {
  etat: 'retour' | 'rien' | 'pasRegarde';
  /** La part de la longueur qu'on a vraiment vue. */
  vu: number;
  retours: RetourLu[];
  doutes: (RetourLu & { raison: RaisonDuRetour })[];
  facades: FacadeLue[];
  /** Le tremblement du mur nu (m). */
  tremble?: number;
}

/** Ce qu'on promet (m) : en dessous, une plaque, une plinthe, du bruit ; pour un bout de cloison, un pli de rideau. */
export const RETOUR = { avanceMin: 0.055, avanceMax: 0.6, largeurMin: 0.14, refendMin: 0.19 };
/**
 * AUSSI PROFOND QU'UN MEUBLE (m), c'en est peut-être un. Posé jusqu'au plafond,
 * lisse et peint, rien ne le distingue d'une gaine dans la profondeur ; et un
 * rangement mince, une colonne à balais n'ont que 28 à 30 cm. Une gaine de moins
 * au plan manque moins qu'un meuble devenu mur.
 */
const PLACARD = 0.27;
const BANDE = 0.1;
const COL = 0.04;

/** Les cases telles que le natif les envoie : quatre octets chacune, en base 64. */
export function deplier(base64: string): CelluleDeMur[] {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const octets: number[] = [];
  for (let i = 0; i + 3 < base64.length; i += 4) {
    const q = [0, 1, 2, 3].map((k) => A.indexOf(base64[i + k]));
    octets.push(q[0] * 4 + Math.floor(q[1] / 16));
    if (q[2] >= 0) octets.push((q[1] % 16) * 16 + Math.floor(q[2] / 4));
    if (q[3] >= 0) octets.push((q[2] % 4) * 64 + q[3]);
  }
  const out: CelluleDeMur[] = [];
  for (let i = 0; i + 3 < octets.length; i += 4) {
    const k = octets[i] + octets[i + 1] * 256 + octets[i + 2] * 65536 + octets[i + 3] * 16777216;
    const champ = (de: number, large: number) => Math.floor(k / 2 ** de) % 2 ** large;
    out.push({
      u: (champ(0, 10) + 0.5) * 0.02, v: (champ(10, 5) + 0.5) * BANDE, w: (champ(15, 7) + 0.5) * 0.01 - 0.4,
      face: champ(22, 2) as CelluleDeMur['face'], n: champ(24, 3), seul: champ(27, 1) === 1, moyen: champ(28, 1) === 1,
    });
  }
  return out;
}

/** La médiane de valeurs pesées. */
function mediane(xs: { x: number; n: number }[]): number {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a.x - b.x);
  let reste = s.reduce((t, { n }) => t + n, 0) / 2;
  for (const { x, n } of s) if ((reste -= n) <= 0) return x;
  return s[s.length - 1].x;
}
const pese = (cs: readonly { n: number }[]) => cs.reduce((t, c) => t + c.n, 0);
const moyenne = (xs: readonly { x: number; n: number }[]) => xs.reduce((t, { x, n }) => t + x * n, 0) / pese(xs);
/** L'écart d'une surface à son plan. En moyenne : les cases font un centimètre, une médiane y sauterait d'une case. */
const tremblement = (cs: readonly CelluleDeMur[], w: (c: CelluleDeMur) => number) => 1.25 * moyenne(cs.map((c) => ({ x: Math.abs(c.w - w(c)), n: c.n })));

/** Un rideau tendu : colonne par colonne, sa face avance et recule, quand le bruit, lui, s'y moyenne. */
function ondule(cs: readonly CelluleDeMur[], w: number): number {
  const par = new Map<number, { x: number; n: number }[]>();
  for (const c of cs) {
    const k = Math.floor(c.u / COL);
    if (!par.has(k)) par.set(k, []);
    par.get(k)!.push({ x: c.w, n: c.n });
  }
  const moyennes = [...par.values()].filter((xs) => pese(xs) >= 8).map((xs) => Math.abs(moyenne(xs) - w));
  return moyennes.length < 3 ? 0 : (1.25 * moyennes.reduce((t, x) => t + x, 0)) / moyennes.length;
}

/**
 * DROITE, OU RONDE ? Un tuyau, un poteau rond, un pli de rideau tournent ; un
 * mur, non. `x` le long de la surface, `y` ce qu'elle fait : sa pente, et sa
 * flèche au milieu.
 */
function galbe(pts: { x: number; y: number; n: number }[]): { pente: number; fleche: number } {
  const xs = pts.map((p) => p.x);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const tiers = [0, 1, 2].map((k) => pts.filter((p) => Math.min(2, Math.floor(((p.x - x0) / (x1 - x0 + 1e-9)) * 3)) === k));
  if (tiers.some((t) => pese(t) < 4)) return { pente: 0, fleche: 0 };
  const [a, b, c] = tiers.map((t) => moyenne(t.map((p) => ({ x: p.y, n: p.n }))));
  const [xa, , xc] = tiers.map((t) => moyenne(t.map((p) => ({ x: p.x, n: p.n }))));
  return { pente: (c - a) / (xc - xa), fleche: Math.abs(b - (a + c) / 2) };
}

/**
 * UN VOILAGE TENDU, DROIT DU SOL AU PLAFOND, a la forme d'un doublage à trois
 * millimètres près. Ce qui le trahit : ses plis TOMBENT. Le même creux se
 * retrouve à la même place en haut et en bas, une bande sur deux ; le bruit
 * d'une plaque, lui, n'a aucune raison d'y revenir.
 */
function plisQuiTombent(cs: readonly CelluleDeMur[], de: number, a: number): boolean {
  const n = Math.ceil((a - de) / COL);
  const profil = (garde: (c: CelluleDeMur) => boolean) => {
    const par = Array.from({ length: n }, () => [] as { x: number; n: number }[]);
    for (const c of cs) if (garde(c)) par[Math.floor((c.u - de) / COL)]?.push({ x: c.w, n: c.n });
    const m = par.map((xs) => (pese(xs) >= 4 ? moyenne(xs) : NaN));
    // La pente, une bosse longue ne sont pas des plis : chaque colonne contre ses trois voisines de chaque côté.
    return m.map((x, i) => {
      const v = m.slice(Math.max(0, i - 3), i + 4).filter((y) => !Number.isNaN(y));
      return Number.isNaN(x) || v.length < 4 ? NaN : x - v.reduce((t, y) => t + y, 0) / v.length;
    });
  };
  const pareils = (p: number[], q: number[]) => {
    const deux = p.flatMap((x, i) => (Number.isNaN(x) || Number.isNaN(q[i]) ? [] : [[x, q[i]]]));
    if (deux.length < 6) return false;
    const [pq, pp, qq] = deux.reduce((t, [x, y]) => [t[0] + x * y, t[1] + x * x, t[2] + y * y], [0, 0, 0]);
    return pq > 0.55 * Math.sqrt(pp * qq) && pq / deux.length > 0.00055 ** 2;
  };
  const vs = cs.map((c) => c.v).sort((p, q) => p - q);
  const mi = vs[Math.floor(vs.length / 2)];
  const paire = (c: CelluleDeMur) => Math.floor(c.v / BANDE) % 2 === 0;
  return pareils(profil((c) => c.v < mi), profil((c) => c.v >= mi)) && pareils(profil(paire), profil((c) => !paire(c)));
}

/** Le nu du mur : RoomPlan le pose à deux centimètres et à un quart de degré près. */
function nuDuMur(cells: readonly CelluleDeMur[]): { a: number; b: number; tremble: number } | null {
  const pres = cells.filter((c) => c.face === 0 && Math.abs(c.w) < 0.05);
  if (pese(pres) < 60) return null;
  let a = mediane(pres.map((c) => ({ x: c.w, n: c.n })));
  let b = 0;
  for (let tour = 0; tour < 3; tour++) {
    const ici = pres.filter((c) => Math.abs(c.w - a - b * c.u) < 0.03);
    const n = pese(ici);
    if (n < 40) return null;
    const mu = ici.reduce((t, c) => t + c.u * c.n, 0) / n;
    const mw = ici.reduce((t, c) => t + c.w * c.n, 0) / n;
    const suu = ici.reduce((t, c) => t + c.n * (c.u - mu) ** 2, 0);
    const suw = ici.reduce((t, c) => t + c.n * (c.u - mu) * (c.w - mw), 0);
    // Une petite longueur ne dit rien de l'angle.
    b = suu > 0.05 * n ? Math.max(-0.02, Math.min(0.02, suw / suu)) : 0;
    a = mw - b * mu;
  }
  const tremble = tremblement(pres.filter((c) => Math.abs(c.w - a - b * c.u) < 0.035), (c) => a + b * c.u);
  return { a, b, tremble: Math.max(0.004, Math.min(0.03, tremble)) };
}

/** Entre deux rails : moins, c'est la dérive du suivi ; plus, ce n'est plus le même meuble. */
const RAILS = { min: 0.024, max: 0.068 };

/** Les panneaux coulissants, face par face. `cells` : le devant du mur, son nu à zéro. */
function lireLesFacades(devant: readonly CelluleDeMur[], L: number, H: number): FacadeLue[] {
  const cols = Math.ceil(L / COL);
  const par = Array.from({ length: cols }, () => [] as CelluleDeMur[]);
  const haut = Array.from({ length: cols }, () => [] as CelluleDeMur[]);
  for (const c of devant) {
    if (Math.abs(c.w) > 0.35) continue;
    const k = Math.min(cols - 1, Math.max(0, Math.floor(c.u / COL)));
    if (c.v > 0.25 && c.v < H - 0.25) par[k].push(c);
    else if (c.v > H - 0.14) haut[k].push(c);
  }
  // Où se tient chaque colonne, et si elle s'y tient de haut en bas.
  const plans = par.map((cs) => {
    if (pese(cs) < 8 || new Set(cs.map((c) => c.v)).size < 5) return NaN;
    const m = mediane(cs.map((c) => ({ x: c.w, n: c.n })));
    const ici = cs.filter((c) => Math.abs(c.w - m) < 0.035);
    return pese(ici) < 0.8 * pese(cs) ? NaN : moyenne(ici.map((c) => ({ x: c.w, n: c.n })));
  });
  // Des paliers : les colonnes qui se suivent dans un même plan, un trou de douze centimètres au plus.
  const paliers: { i: number; f: number; w: number; n: number }[] = [];
  for (let i = 0; i < cols; i++) {
    const w = plans[i];
    if (Number.isNaN(w)) continue;
    const p = paliers[paliers.length - 1];
    if (p && i - p.f <= 3 && Math.abs(w - p.w) < 0.013) {
      p.w = (p.w * p.n + w) / (p.n + 1);
      p.n++;
      p.f = i;
    } else paliers.push({ i, f: i, w, n: 1 });
  }
  const grands = paliers.filter((p) => (p.f - p.i + 1) * COL >= 0.45 && p.n >= 0.6 * (p.f - p.i + 1));
  const large = (p: { i: number; f: number }) => (p.f - p.i + 1) * COL;
  const out: FacadeLue[] = [];
  for (let i = 0; i + 1 < grands.length; ) {
    let f = i;
    while (f + 1 < grands.length) {
      const [p, q] = [grands[f], grands[f + 1]];
      const pas = Math.abs(p.w - q.w);
      const memes = Math.min(large(p), large(q)) >= 0.78 * Math.max(large(p), large(q));
      if ((q.i - p.f - 1) * COL > 0.13 || !memes || pas < RAILS.min || pas > RAILS.max) break;
      // Deux rails seulement : le troisième panneau revient dans le plan du premier.
      if (f > i && Math.abs(q.w - grands[f - 1].w) > 0.015) break;
      f++;
    }
    const suite = grands.slice(i, f + 1);
    i = f + 1;
    if (suite.length < 2 || suite.some((p) => large(p) > 1.5)) continue;
    const devantW = Math.max(...suite.map((p) => p.w));
    const derriereW = Math.min(...suite.map((p) => p.w));
    const milieu = (devantW + derriereW) / 2;
    // LE RAIL : au-dessus du panneau de derrière, quelque chose se tient encore dans le plan de devant.
    const derriere = suite.filter((p) => p.w < milieu);
    const rail = Math.min(...derriere.map((p) => {
      const part = (cs: CelluleDeMur[]) => pese(cs.filter((c) => c.w > milieu && c.w < devantW + 0.03)) / Math.max(1, pese(cs));
      const la = haut.slice(p.i + 2, p.f - 1);
      const vues = la.filter((cs) => pese(cs) > 0);
      if (vues.length < 0.5 * la.length || vues.filter((cs) => cs.some((c) => c.w > milieu)).length < 0.5 * vues.length) return 0;
      return part(la.flat()) - part(par.slice(p.i + 2, p.f - 1).flat());
    }));
    if (rail < 0.22) continue;
    const [p, q] = [suite[0], suite[suite.length - 1]];
    out.push({ de: p.i * COL < 0.09 ? 0 : p.i * COL, a: (q.f + 1) * COL > L - 0.09 ? L : (q.f + 1) * COL, avance: devantW, decalage: devantW - derriereW, panneaux: suite.length });
  }
  return out;
}

/** Lire un mur de longueur `L` et de hauteur `H`. Les baies et les meubles se jugent ensuite (`trancherLeMur`). */
export const lireLeMur = (brutes: readonly CelluleDeMur[], L: number, H: number): MurLu => dunTrait(lireParEtapes(brutes, L, H));

function* lireParEtapes(brutes: readonly CelluleDeMur[], L: number, H: number): ParEtapes<MurLu> {
  const nu = nuDuMur(brutes);
  if (!nu) return { etat: 'pasRegarde', vu: 0, retours: [], doutes: [], facades: [] };
  yield;
  const cells = brutes.map((c) => ({ ...c, w: c.w - nu.a - nu.b * c.u }));
  const devant = cells.filter((c) => c.face === 0);
  const cols = Math.ceil(L / COL);
  const bandes = Math.floor((H - 0.02) / BANDE);
  const facades = lireLesFacades(devant, L, H);
  yield;
  const col = (u: number) => Math.min(cols - 1, Math.max(0, Math.floor(u / COL)));
  const bande = (v: number) => Math.min(bandes - 1, Math.floor(v / BANDE));

  // Vue, une colonne l'est en haut et au milieu ; le bas se cache derrière les meubles.
  const etages = Array.from({ length: cols }, () => new Set<number>());
  for (const c of cells) if (c.w < 0.75) for (const k of [-1, 0, 1]) etages[col(c.u + k * COL)].add(bande(c.v));
  const vues = etages.map((s) => (s.has(bandes - 1) || s.has(bandes - 2)) && s.size >= bandes * 0.5);
  const vu = vues.filter(Boolean).length / cols;
  yield;

  const trouves: RetourLu[] = [];
  const doutes: MurLu['doutes'] = [];
  const douter = (r: RetourLu, raison: RaisonDuRetour) => doutes.push({ ...r, raison });
  const occupe = (de: number, a: number) => [...trouves, ...doutes].some((r) => Math.min(a, r.a) - Math.max(de, r.de) > 0.5 * Math.min(a - de, r.a - r.de));

  /** Les bandes où ces cases se montrent : la plus basse, la plus haute, combien. */
  const etendue = (cs: readonly CelluleDeMur[], mini = 2) => {
    const par = new Array<number>(bandes).fill(0);
    for (const c of cs) par[bande(c.v)] += c.n;
    const la = par.flatMap((n, i) => (n >= mini ? [i] : []));
    const bas = la[0] ?? bandes;
    const sommet = la[la.length - 1] ?? -1;
    return { bas, sommet, part: sommet < bas ? 0 : la.length / (sommet - bas + 1), auPlafond: sommet >= bandes - 2, auSol: bas * BANDE <= 0.7 };
  };
  /** Le mur nu se voit-il juste à côté, de haut en bas ? Un montant de bibliothèque n'en a pas, un pli de rideau non plus. */
  const nuACote = (u: number, sens: 1 | -1) => {
    const la = devant.filter((c) => (c.u - u) * sens > 0.02 && (c.u - u) * sens < 0.35);
    const cs = la.filter((c) => Math.abs(c.w) < 0.035);
    const e = etendue(cs);
    // Des tablettes laissent voir le mur entre elles : au-dessus des meubles bas, rien ne doit s'avancer.
    const avances = la.filter((c) => c.v > 1.2 && c.w > 0.06);
    return e.auPlafond && pese(avances) <= 0.1 * pese(cs) && new Set(cs.map((c) => bande(c.v))).size >= 0.4 * bandes;
  };
  /**
   * Un tuyau se referme des DEUX côtés à mesure qu'il avance : la moyenne des
   * deux joues le dit. La dérive du suivi, elle, les pousse du même côté, et s'annule.
   */
  const seReferme = (gauche: readonly CelluleDeMur[], droite: readonly CelluleDeMur[]) => {
    const pente = (cs: readonly CelluleDeMur[]) => galbe(cs.map((c) => ({ x: c.w, y: c.u, n: c.n }))).pente;
    const deux = [...(gauche.length ? [pente(gauche)] : []), ...(droite.length ? [-pente(droite)] : [])];
    const p = deux.reduce((t, x) => t + x, 0) / Math.max(1, deux.length);
    return p > (deux.length === 2 ? 0.13 : 0.3);
  };
  const deuxEndroits = (cs: readonly CelluleDeMur[]) => pese(cs.filter((c) => !c.seul)) >= 0.4 * pese(cs);

  // --- les bouts de cloison : deux joues dos à dos, à moins de vingt centimètres
  const flanc = (face: 2 | 3) => {
    const par = Array.from({ length: Math.ceil(L / 0.02) + 1 }, () => [] as CelluleDeMur[]);
    for (const c of cells) if (c.face === face && c.w > 0.04 && c.w < 0.72) par[Math.floor(c.u / 0.02)]?.push(c);
    const pics: { u: number; cs: CelluleDeMur[] }[] = [];
    for (let i = 1; i + 1 < par.length; i++) {
      const cs = [...par[i - 1], ...par[i], ...par[i + 1]];
      if (pese(par[i]) < pese(par[i - 1]) || pese(par[i]) <= pese(par[i + 1])) continue;
      const e = etendue(cs);
      if (cs.length < 20 || !e.auPlafond || e.part < 0.6 || e.bas * BANDE > 0.9) continue;
      pics.push({ u: mediane(cs.map((c) => ({ x: c.u, n: c.n }))), cs });
    }
    return pics;
  };
  const bout = (cs: CelluleDeMur[]) => [...cs].sort((p, q) => q.w - p.w)[Math.floor(cs.length * 0.04)].w;
  const nezEntre = (u0: number, u1: number) => devant.filter((c) => c.u > u0 && c.u < u1 && c.w > 0.1 && c.w < 0.75);
  /** `gauche` et `droite` : ses joues ; l'une peut manquer. */
  const cloison = (de: number, a: number, gauche: CelluleDeMur[], droite: CelluleDeMur[]) => {
    const e = a - de;
    // Un tuyau de vingt centimètres ressemble à un bout de cloison trapu : celui-là se lit comme une saillie.
    if (e < 0.055 || e > 0.2 || occupe(de, a)) return;
    if (!nuACote(de, -1) || !nuACote(a, 1)) return;
    const bouts = [gauche, droite].filter((cs) => cs.length > 0).map(bout);
    const nez = nezEntre(de, a);
    const avance = pese(nez) >= 8 ? mediane(nez.map((c) => ({ x: c.w, n: c.n }))) : Math.max(...bouts);
    if (avance < Math.max(RETOUR.refendMin, (e < 0.14 ? 1.45 : 2) * e)) return;
    const r: RetourLu = { type: 'refend', de, a, avance };
    if (avance > 0.68) douter(r, 'incomplet');
    else if (seReferme(gauche, droite) || Math.max(...bouts) - Math.min(...bouts) > 0.12 || pese(nez) < 8 || !etendue(nez, 1).auPlafond) douter(r, 'irregulier');
    // Ses deux joues se tournent le dos : qui les a vues toutes les deux est passé d'un côté, puis de l'autre.
    else if ((!gauche.length || !droite.length) && !deuxEndroits([...gauche, ...droite])) douter(r, 'unSeulEndroit');
    else trouves.push(r);
  };
  const gauches = flanc(3);
  yield;
  const droites = flanc(2);
  yield;
  for (const g of gauches) for (const d of droites) cloison(g.u, d.u, g.cs, d.cs);
  yield;
  /*
    UNE SEULE JOUE : contre un angle, on ne passe jamais de l'autre côté. Le
    bout de la cloison dit alors son épaisseur.
  */
  for (const [pics, sens] of [[gauches, 1], [droites, -1]] as const) {
    for (const j of pics) {
      if ([...trouves, ...doutes].some((r) => Math.abs((sens > 0 ? r.de : r.a) - j.u) < 0.05)) continue;
      const w = bout(j.cs);
      const nez = nezEntre(Math.min(j.u, j.u + sens * 0.22), Math.max(j.u, j.u + sens * 0.22)).filter((c) => Math.abs(c.w - w) < 0.04);
      if (pese(nez) < 8) continue;
      const loin = nez.map((c) => (c.u - j.u) * sens).sort((p, q) => p - q)[Math.ceil(nez.length * 0.97) - 1] + 0.01;
      const autre = j.u + sens * loin;
      if (sens > 0) cloison(j.u, autre, j.cs, []);
      else cloison(autre, j.u, [], j.cs);
    }
  }

  // --- les faces décalées du nu
  const bacs = new Array<number>(130).fill(0);
  const bac = (w: number) => Math.floor((w + 0.45) * 100);
  for (const c of devant) if (Math.abs(c.w) > 0.04 && bac(c.w) >= 0 && bac(c.w) < 130) bacs[bac(c.w)] += c.n;
  const somme = (k: number) => (bacs[k - 1] ?? 0) + (bacs[k] ?? 0) + (bacs[k + 1] ?? 0);
  const pics: number[] = [];
  for (let i = 1; i < 129; i++) if (somme(i) >= 25 && somme(i) >= somme(i - 1) && somme(i) > somme(i + 1)) pics.push(i);
  const tient = Math.max(0.022, Math.min(0.035, 2.5 * nu.tremble));
  for (const pic of pics.sort((p, q) => somme(q) - somme(p))) {
    yield;
    const d0 = (pic + 0.5) / 100 - 0.45;
    if (Math.abs(d0) > 0.75) continue;
    const etroit = Math.min(tient, Math.abs(d0) * 0.45);
    const face = devant.filter((c) => Math.abs(c.w - d0) < etroit);
    const parCol = Array.from({ length: cols }, () => new Set<number>());
    for (const c of face) for (const k of [-1, 0, 1]) parCol[col(c.u) + k]?.add(bande(c.v));
    // Une colonne lui appartient si on l'y voit sur un bon tiers de ce qu'on a vu.
    const siennes = parCol.map((s, i) => s.size >= 4 && s.size >= etages[i].size * 0.4);
    for (let i = 0; i < cols; i++) {
      if (!siennes[i]) continue;
      let f = i;
      for (let k = i + 1; k < cols && k - f <= 3; k++) if (siennes[k]) f = k;
      const c0 = i * COL;
      const c1 = (f + 1) * COL;
      i = f;
      const dedans = face.filter((c) => c.u >= c0 - 0.02 && c.u <= c1 + 0.02);
      const avance = moyenne(dedans.map((c) => ({ x: c.w, n: c.n })));
      if (!(Math.abs(avance) >= RETOUR.avanceMin) || pese(dedans) < 25) continue;
      const s = Math.sign(avance);
      // Ses bords : sa joue quand on la voit, le dernier point de sa face sinon.
      const us = dedans.map((c) => c.u).sort((p, q) => p - q);
      const e0 = us[Math.floor(us.length * 0.01)] - 0.01;
      const e1 = us[Math.ceil(us.length * 0.99) - 1] + 0.01;
      const joue = (u: number, sens: 2 | 3) => {
        const cs = cells.filter((c) => c.face === sens && Math.abs(c.u - u) < 0.07 && c.w * s > 0.015 && c.w * s < Math.abs(avance) - 0.01);
        return { cs, u: pese(cs) >= 8 ? mediane(cs.map((c) => ({ x: c.u, n: c.n }))) : NaN, bandes: new Set(cs.map((c) => bande(c.v))).size };
      };
      const jg = joue(e0, s > 0 ? 3 : 2);
      const jd = joue(e1, s > 0 ? 2 : 3);
      const auCoin0 = e0 < 0.09;
      const auCoin1 = e1 > L - 0.09;
      const de = auCoin0 ? 0 : Number.isNaN(jg.u) ? e0 : jg.u;
      const a = auCoin1 ? L : Number.isNaN(jd.u) ? e1 : jd.u;
      const large = a - de;
      if (large < RETOUR.largeurMin || occupe(de, a) || Math.abs(avance) > RETOUR.avanceMax) continue;
      const r: RetourLu = { type: 'saillie', de, a, avance };

      // Tout ce que l'on voit sur sa largeur, une main en dedans.
      const marge = Math.min(0.05, large / 5);
      const sur = devant.filter((c) => c.u > de + marge && c.u < a - marge);
      const sien = sur.filter((c) => Math.abs(c.w - avance) < etroit);
      const nuDerriere = sur.filter((c) => (s > 0 ? c.w < avance - Math.max(0.035, etroit) : Math.abs(c.w) < 0.035));
      const e = etendue(sien);
      /*
        DU SOL AU PLAFOND, OU CE N'EST PAS UN MUR. Le nu qui se voit derrière —
        au-dessus d'une armoire, d'un radiateur, d'une porte ouverte — clôt la
        question : ce n'est rien, pas un doute.
      */
      if (pese(nuDerriere) > 0.06 * pese(sur) || etendue(nuDerriere, 3).sommet >= bandes - 3) continue;
      if (!e.auPlafond) {
        // Le plafond n'a été vu nulle part ici : on ne sait pas.
        if (!vues.slice(col(de), col(a) + 1).some(Boolean)) douter(r, 'incomplet');
        continue;
      }
      if (!e.auSol || e.part < 0.7) { douter(r, 'incomplet'); continue; }
      // La face : aussi plane que le mur nu, et rien qui regarde de côté dedans.
      const rond = galbe(sien.map((c) => ({ x: c.u, y: c.w, n: c.n })));
      const plis = cells.filter((c) => c.face >= 2 && c.u > de + marge + 0.02 && c.u < a - marge - 0.02 && Math.abs(c.w - avance) < 0.05);
      const debord = sur.filter((c) => Math.abs(c.w - avance) >= etroit && Math.abs(c.w - avance) < 0.12);
      // Un gros tuyau, un poteau rond : la face bombe, ou bombe un peu et les deux joues se referment.
      const bombe = large < 0.45
        ? rond.fleche > 0.0025 || (avance > 0.1 && rond.fleche > 0.0012 && seReferme(jg.cs, jd.cs))
        : rond.fleche > 0.009;
      const plane = tremblement(sien, () => avance) <= nu.tremble + 0.006 && ondule(sien, avance) <= 0.007 && Math.abs(rond.pente) <= 0.06;
      if (!plane || bombe || pese(plis) > 0.08 * pese(sien) || pese(debord) > 0.08 * pese(sien)) { douter(r, 'irregulier'); continue; }
      if (avance > PLACARD) { douter(r, 'placard'); continue; }
      /*
        SES JOUES. Une marche de moins de huit centimètres ne se montre pas.
        Contre un angle, on ne passe parfois jamais du côté où se verrait la
        seconde : le mur nu, vu juste à côté d'elle, en tient lieu.
      */
      const petite = Math.abs(avance) < 0.08;
      const vue = (j: typeof jg) => j.bandes >= 0.3 * bandes;
      const [g, d] = [auCoin0 || petite || vue(jg), auCoin1 || petite || vue(jd)];
      if (!(g || (d && nuACote(de, -1))) || !(d || (g && nuACote(a, 1)))) { douter(r, 'sansJoue'); continue; }
      // Un doublage part d'un angle ; ce qui pend au milieu du mur, large et mince, est un tissu.
      if (avance > 0 && avance < 0.22 && large > 0.5) {
        const pend = large > 1 && !auCoin0 && !auCoin1;
        if (pend || plisQuiTombent(sien.filter((c) => c.u > de + 0.04 && c.u < a - 0.04), de, a)) { douter(r, 'rideau'); continue; }
      }
      /*
        PARTI D'UN ANGLE, SON BORD LIBRE LE JUGE. Une plaque s'arrête sur une arête
        droite, et cache le mur ; un rideau s'arrête sur un pli, une porte ouverte
        laisse voir le mur derrière elle.
      */
      if (avance > 0 && avance < 0.22 && auCoin0 !== auCoin1) {
        const [u, sens, cs] = auCoin0 ? [a, -1, jd.cs] as const : [de, 1, jg.cs] as const;
        const mu = pese(cs) >= 8 ? moyenne(cs.map((c) => ({ x: c.u, n: c.n }))) : NaN;
        if (Math.sqrt(moyenne(cs.map((c) => ({ x: (c.u - mu) ** 2, n: c.n })))) > 0.016) { douter(r, 'rideau'); continue; }
        const ombre = devant.filter((c) => (c.u - u) * sens > 0.025 && (c.u - u) * sens < 0.025 + avance);
        const derriere = ombre.filter((c) => c.w > -0.05 && c.w < avance - 0.035);
        if (pese(derriere) > 0.02 * pese(ombre.filter((c) => Math.abs(c.w - avance) < 0.03))) { douter(r, 'detache'); continue; }
      }
      /*
        UN PANNEAU N'EST PAS UNE GAINE. Rien de ce qui se coffre au milieu d'un mur
        ne fait à la fois plus de 60 cm de large et moins de 10 de profond ; et
        au-delà d'un doublage, rien ne continue au ras du plafond dans son plan :
        au-delà d'un panneau, son rail.
      */
      if (avance > 0 && avance < 0.22) {
        const rail = ([[auCoin0, de, -1], [auCoin1, a, 1]] as const).some(([coin, u, sens]) => {
          const la = coin ? [] : devant.filter((c) => (c.u - u) * sens > 0.03 && (c.u - u) * sens < 0.6 && c.v > H - 0.14);
          return pese(la) >= 8 && pese(la.filter((c) => Math.abs(c.w - avance) < 0.03)) > 0.14 * pese(la);
        });
        if (rail || (avance < 0.1 && large > 0.6 && !auCoin0 && !auCoin1)) { douter(r, 'coulissant'); continue; }
      }
      if (!deuxEndroits(sien)) { douter(r, 'unSeulEndroit'); continue; }
      trouves.push(r);
    }
  }
  trouves.sort((p, q) => p.de - q.de);
  return { etat: trouves.length ? 'retour' : vu >= 0.6 ? 'rien' : 'pasRegarde', vu, retours: trouves, doutes, facades, tremble: nu.tremble };
}

/**
 * Le mur, une fois retiré ce que RoomPlan explique déjà : une baie, un meuble posé là.
 *
 * LES POINTS MOYENS COMPTENT ICI. Un mur est grand et plan : là où l'iPhone
 * n'est sûr qu'à moitié, ils comblent des trous sans rien inventer (quand neuf
 * points sur dix sont moyens : 35 retours sur 40 au lieu de 27, aucun faux).
 * Au-dessus d'une baie, non : voir `avecLesHautsLus`.
 */
export const trancherLeMur = (d: DevantDeMur): MurLu => dunTrait(trancherParEtapes(d));

function* trancherParEtapes(d: DevantDeMur): ParEtapes<MurLu> {
  const cases = deplier(d.cases);
  yield;
  const lu = yield* lireParEtapes(cases, d.longueur, d.hauteur);
  const sur = (r: RetourLu, zones: number[][]) => zones.some(([u0, u1]) => Math.min(r.a, u1 / 1000) - Math.max(r.de, u0 / 1000) > Math.min(0.05, (r.a - r.de) / 4));
  const auBord = (r: RetourLu) => d.baies.some(([u0, u1]) => r.a > u0 / 1000 - 0.3 && r.de < u1 / 1000 + 0.3);
  const garde: RetourLu[] = [];
  const doutes = [...lu.doutes];
  const facades = lu.facades.map((f) => [f.de * 1000, f.a * 1000]);
  for (const r of lu.retours) {
    if (sur(r, facades)) doutes.push({ ...r, raison: 'coulissant' });
    else if (sur(r, d.baies)) doutes.push({ ...r, raison: 'baie' });
    else if (sur(r, d.meubles)) doutes.push({ ...r, raison: 'meuble' });
    else if (r.avance > 0 && r.avance < (r.type === 'refend' ? 0.25 : 0.22) && r.a - r.de < 0.6 && auBord(r)) doutes.push({ ...r, raison: 'rideau' });
    else garde.push(r);
  }
  return { ...lu, retours: garde, doutes, etat: garde.length ? 'retour' : lu.etat === 'retour' ? 'rien' : lu.etat };
}

/** Tous les murs d'un relevé, l'un après l'autre. */
export function* lireLesMurs(devants: readonly DevantDeMur[]): ParEtapes<RetourDuMur[]> {
  const retours: RetourDuMur[] = [];
  for (const d of devants) {
    const lu = yield* trancherParEtapes(d);
    retours.push({
      mur: d.id, etat: lu.etat, vu: lu.vu, longueur: d.longueur, cote: d.cote, ...(d.place ? { place: d.place } : {}),
      retours: lu.retours.map(({ type, de, a, avance }) => ({ type, de, a, avance })),
      doutes: lu.doutes.map((x) => ({ raison: x.raison, largeur: x.a - x.de, avance: x.avance })),
      ...(lu.facades.length ? { facades: lu.facades } : {}),
      ...(lu.tremble === undefined ? {} : { tremble: lu.tremble }),
    });
    yield;
  }
  return retours;
}

/**
 * PLEINE, OU VITRÉE ? Relevé du patron : son dressing fermé, une double porte de
 * plus d'un mètre soixante jamais ouverte, sortait en baie vitrée. RoomPlan dit
 * « porte » des deux. Le laser, lui, s'arrête sur un panneau et traverse une
 * vitre ; et ce qui bouche une vitre ne se tient pas là : un volet est derrière
 * elle, un store au fond du tableau, un rideau devant le mur. Un panneau de
 * placard est au nu du mur, à trois centimètres près ; son voisin, sur l'autre
 * rail, un peu derrière.
 *
 * `pleine` : sûr ; sinon le plan ne change pas. Un miroir ne rend rien d'ici : un
 * panneau plein à côté de lui suffit ; deux miroirs se lisent à leur reflet
 * (`estUnMiroir`).
 * `null` : le mur à côté n'est pas assez vu pour en juger.
 */
type GrandeBaie = NonNullable<ScanResult['grandes']>[string];
export function facadePleine(cells: readonly CelluleDeMur[], de: number, a: number, haut: number): GrandeBaie | null {
  const face = cells.filter((c) => c.face === 0 && Math.abs(c.w) < 0.25);
  const autour = face.filter((c) => Math.abs(c.w) < 0.06 && (c.u < de - 0.06 || c.u > a + 0.06 || c.v > haut + 0.1));
  // Sans mur vu à côté, « au nu du mur » ne veut rien dire.
  if (pese(autour) < 60) return null;
  const nu = mediane(autour.map((c) => ({ x: c.w, n: c.n })));
  const [bas, sommet] = [Math.round(0.6 / BANDE), Math.floor((Math.min(haut - 0.12, 1.9)) / BANDE)];
  const pas = 2 * COL;
  const n = Math.floor((a - de - 2 * pas) / pas);
  if (n < 8 || sommet - bas < 8) return null;
  const par = Array.from({ length: n }, () => [] as CelluleDeMur[]);
  for (const c of face) {
    const b = Math.floor(c.v / BANDE);
    if (b >= bas && b < sommet) par[Math.floor((c.u - de - pas) / pas)]?.push(c);
  }
  /** Le plan de chaque colonne ; `NaN` : rien n'en revient ; `null` : autre chose. */
  const plans = par.map((cs) => {
    if (pese(cs) < 0.25 * (sommet - bas)) return NaN;
    const w = mediane(cs.map((c) => ({ x: c.w, n: c.n })));
    const ici = cs.filter((c) => Math.abs(c.w - w) < 0.03);
    const plein = new Set(ici.map((c) => Math.floor(c.v / BANDE))).size >= 0.8 * (sommet - bas);
    const net = pese(ici) >= 0.8 * pese(cs) && pese(ici.filter((c) => !c.moyen)) >= 0.5 * pese(ici);
    return plein && net && w - nu > -0.1 && w - nu < NU ? w - nu : null;
  });
  const vues = plans.filter((w): w is number => w !== null && !Number.isNaN(w));
  const devant = vues.filter((w) => w > -NU);
  // Entre deux panneaux, une colonne à cheval ; au-delà, ce n'est pas une façade.
  const autre = plans.filter((w) => w === null).length;
  const pleine = autre <= Math.max(1, 0.1 * n) && vues.length >= 0.4 * n && devant.length >= 0.3 * n;
  const milieu = mediane(par.flat().map((c) => ({ x: c.w, n: c.n })));
  return { pleine, part: vues.length / n, revient: 1 - plans.filter(Number.isNaN).length / n, ...(Number.isNaN(milieu) ? {} : { retrait: nu - milieu }) };
}
/** Un panneau de placard est au nu du mur, à ça près (m). */
const NU = 0.035;

/** Derrière elle, le laser retrouve la pièce : un point sur deux (on n'a pas tout vu de face), et assez pour que ce ne soit pas un hasard. */
const estUnMiroir = (reflet?: number[]) => !!reflet && reflet[0] >= 150 && reflet[1] >= 0.5 * reflet[0];

/** En dessous, une « porte » reste une porte : personne ne la prend pour une baie (voir `baiesVitrees`). */
const GRANDE = 1.6;

/**
 * LES GRANDES BAIES D'UN RELEVÉ, avant le plan. Un seul mur se lit pour chacune ;
 * un relevé qui n'en a pas ne coûte rien. Les fenêtres se lisent aussi : elles ne
 * changent pas, mais une vraie vitre dit ce que le laser y voit.
 */
export function avecLesGrandesBaies<R extends ScanResult>(r: R): R {
  const { devants, abords } = r;
  if (!devants?.length) return r;
  const surfaces = [r, ...(r.rooms ?? [])].flatMap((x) => x.surfaces ?? []);
  const grandes: NonNullable<ScanResult['grandes']> = {};
  for (const o of surfaces) {
    const t = o.transform;
    if ((o.type !== 'door' && o.type !== 'window') || o.length < GRANDE || !t || grandes[o.id]) continue;
    for (const d of devants) {
      const mur = d.place && surfaces.find((x) => x.id === d.id && x.type === 'wall');
      if (!mur?.transform) continue;
      const [cx, cz, ux, uz] = d.place!;
      const [dx, dz] = [t[12] - cx, t[14] - cz];
      const u = dx * ux + dz * uz + d.longueur / 2;
      if (Math.abs(t[0] * ux + t[2] * uz) < 0.98 || Math.abs(dz * ux - dx * uz) > 0.2) continue;
      if (u - o.length / 2 < -0.1 || u + o.length / 2 > d.longueur + 0.1) continue;
      const haut = t[13] + o.height / 2 - (mur.transform[13] - mur.height / 2);
      const lue = facadePleine(deplier(d.cases), u - o.length / 2, u + o.length / 2, haut);
      const reflet = abords?.[o.id]?.reflet;
      if (lue) grandes[o.id] = { ...lue, pleine: lue.pleine || estUnMiroir(reflet), ...(reflet ? { reflet } : {}) };
    }
  }
  return Object.keys(grandes).length ? { ...r, grandes } : r;
}

/** Les seuls murs où une façade peut se cacher sous une porte : ceux qui portent une baie de plus d'un mètre. */
export const lireLesGrandesBaies = (devants: readonly DevantDeMur[] = []): RetourDuMur[] =>
  dunTrait(lireLesMurs(devants.filter((d) => d.baies.some(([u0, u1]) => u1 - u0 > 1050))));

/** LE RELEVÉ, SES MURS LUS, D'UN TRAIT : les cases s'arrêtent ici. Des secondes sur l'iPhone (voir `RETOURS_LUS`). */
export function avecLesRetoursLus<R extends ScanResult>(r: R): R {
  if (!r.devants) return r;
  const { devants, ...reste } = r;
  return { ...(reste as R), retours: dunTrait(lireLesMurs(devants)) };
}
