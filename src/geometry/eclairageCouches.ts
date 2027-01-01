/**
 * ENGENDRER — deuxième temps de l'éclairagiste (voir `propositionsLumiere`).
 *
 * Des COUCHES, qui ne connaissent pas les pièces : seulement les faits lus par
 * `eclairagePiece`. Quatre genres, qui se combinent librement :
 *   S  des spots en rangs, en paires, aux angles, en pourtour ;
 *   V  un point qu'on regarde : suspension, plafonniers, rail, trait de lumière ;
 *   T  une tâche : la table, le plan de travail, le miroir, le lit, les façades ;
 *   A  l'ambiance : la corniche, un mur éclairé, des appliques.
 *
 * AJUSTER : un rang n'est jamais une liste de points corrigés un à un. C'est un
 * centre, un écart, un nombre : ses écarts sont donc TOUJOURS égaux et il est
 * toujours symétrique. On essaie quelques centres (le milieu, l'axe du lit, de
 * la table, la rangée voisine) et quelques écarts, et l'on garde le moins cher
 * qui tienne. Une pièce en L se découpe en BANDES communes à toutes ses
 * parties : leurs rangées et leurs colonnes se prolongent d'une partie à l'autre.
 *
 * QUAND LA PIÈCE NE SE LAISSE PAS METTRE EN RANGS (un U, un cercle, un placard
 * encombré), on la COUVRE (`couvrir`) : chaque lampe va au milieu de ce qu'elle
 * éclaire, puis on aligne ce qui l'est presque. Aucune forme n'est sans réponse.
 */
import { pointInPolygon } from './appearance';
import type { Zone } from './ceiling';
import { modelesDuRole, type RoleDeLuminaire } from './choixDuLuminaire';
import {
  aireDe, auBord, borne, contreLeMur, cote, dansLesYeux, dansUnBattant, dist, enMots, larg, milieu, poleDe, pointInZone, prof, repartis, surLeMur, tient,
  type Axe, type Besoin, type Couche, type Lecture, type MurLu, type P, type Plateau, type Rangee, type Voulu,
} from './eclairagePiece';
import type { Pt } from './floorplan';
import { bornes, empriseDe, type Luminaire, type ModeleDeLuminaire, type StyleDeLuminaire } from './luminaires';
import * as R from './reperesLumiere';
import { rubanPeripherique } from './ruban';
import { volumeAt } from './volumes';

export type Famille =
  | 'centre' | 'angles' | 'paires' | 'ligne' | 'lignes' | 'trame' | 'pourtour' | 'table' | 'ilot' | 'plan' | 'lavage' | 'rangement'
  | 'chevets' | 'miroir' | 'corniche' | 'rail' | 'trait' | 'appliques' | 'bureau' | 'lecture' | 'atelier' | 'salon';

export interface CoucheDeLumiere {
  /** Ce qui la distingue d'une autre : deux idées de mêmes clés sont la même idée. */
  cle: string;
  /** `X` : ce qui est déjà posé, et qu'on garde. */
  genre: 'S' | 'V' | 'T' | 'A' | 'X';
  famille: Famille;
  points: P[];
  /** Pour le nom (« deux lignes de trois spots ») et pour la phrase (« un tous les 1,53 m »). */
  nom: string;
  phrase: string;
  /** 0 à 1 : à quel point les écarts sont ceux du métier. */
  soin: number;
  besoin?: Besoin;
  /** Ce qui est déjà posé sert déjà ces besoins-là. */
  sert?: Set<Besoin>;
  /** Là, les spots de la pièce lui laissent la place. */
  boite?: Zone;
}

const humide = (l: Lecture) => l.piece.usage === 'sdb' || l.piece.usage === 'exterieur' || l.humides.length > 0;
const SERVICE = ['wc', 'circulation', 'autre'];

/** LE LUMINAIRE D'UN RÔLE, à la taille et à la hauteur voulues ; `k` : le suivant dans l'ordre du goût. */
export function luminaire(l: Lecture, role: RoleDeLuminaire, voulu: Voulu = {}, style: StyleDeLuminaire = l.style ?? 'epure', k = 0): { lum: Luminaire; m: ModeleDeLuminaire; d: number } | null {
  const u = l.piece.usage;
  const blanc = u === 'cuisine' || u === 'sdb' || u === 'autre' ? 3000 : 2700;
  const bons = modelesDuRole(role, style, {
    humide: humide(l), hauteur: l.H, aire: l.aire, repos: u === 'chambre' || u === 'sejour', enfant: l.enfant, service: SERVICE.includes(u),
    ...(role === 'table' ? { rond: l.besoins.find((b) => b.quoi === 'manger')?.plateau?.rond ?? false } : {}),
  }).flatMap(({ modele: m, finition }) => {
    let taille = Math.round(borne(voulu.taille ?? m.taille.defaut, m.taille.min, m.taille.max) * 100) / 100;
    const lum: Luminaire = { modele: m.id, blanc, ...(finition ? { finition } : {}) };
    if (voulu.descente !== undefined && m.descente) {
      // Le corps tient-il dans la descente voulue ? Sinon, plus petit ; sinon, un autre modèle.
      while (bornes(m, l.H, taille).descente!.min > voulu.descente + 0.005 && taille > m.taille.min + 0.001) taille = Math.max(m.taille.min, Math.round((taille - 0.05) * 100) / 100);
      const b = bornes(m, l.H, taille).descente!;
      if (voulu.descente < b.min - 0.005 || voulu.descente > b.max + 0.005) return [];
      lum.descente = Math.round(voulu.descente * 100) / 100;
    }
    if (voulu.taille !== undefined) lum.taille = taille;
    if (voulu.angle !== undefined) lum.angle = voulu.angle;
    return [{ lum, m, d: empriseDe({ modele: m.id, taille }).long }];
  });
  return bons.length ? bons[k % bons.length] : null;
}

const point = (kind: P['kind'], at: Pt, f: { lum: Luminaire; m: ModeleDeLuminaire }, couche: Couche, role: RoleDeLuminaire, voulu: Voulu = {}): P => ({ kind, at, luminaire: { ...f.lum }, modele: f.m, couche, role, voulu });

/** Chaque ligne de spots est un rang : elle se déplace d'un bloc. */
let rang = 0;
export const auDebut = () => { rang = 0; };
/**
 * RIEN NE PEUT PENDRE LÀ : un ventilateur, une bouche d'air, un détecteur tient le plafond au-dessus de la table. Elle
 * restait sans lampe. Deux spots encastrés de part et d'autre, ou un seul au plus près, hors des pales : sous elles, la
 * lumière battrait. Une suspension décalée, elle, aurait l'air d'une erreur.
 */
function spotsDuPlateau(l: Lecture, b: Besoin): CoucheDeLumiere | null {
  const p = b.plateau!;
  const lu = surTable(l);
  const vide = { ...lu, obstacles: [] };
  const libre = (q: Pt) => tient(lu, q, 'spot') && !aMoitieSurLeRepas(l, q, 0, b);
  if (!tient(vide, p.c, 'plafonnier', 0.3) || !l.obstacles.some((o) => dist(o.at, p.c) < R.LIBRE[o.kind] + 0.5)) return null;
  const v = { x: -p.u.z, z: p.u.x };
  const a = (s: number, t: number): Pt => ({ x: p.c.x + p.u.x * s + v.x * t, z: p.c.z + p.u.z * s + v.z * t });
  const [S, T] = [p.L / 2 - 0.12, p.W / 2 - 0.12];
  const pas = (k: number) => Array.from({ length: Math.floor((k - 0.27) / 0.05) + 1 }, (_, i) => 0.27 + i * 0.05).filter((x) => x <= k);
  // La paire la plus proche du quart de la table : elle l'éclaire d'un bout à l'autre.
  const paire = (k: number, L: number, ou: (x: number) => Pt) => {
    const x = pas(k).filter((q) => libre(ou(q)) && libre(ou(-q))).sort((q, r) => Math.abs(q - L / 4) - Math.abs(r - L / 4))[0];
    return x === undefined ? null : [ou(-x), ou(x)];
  };
  let ligne = paire(S, p.L, (x) => a(x, 0)) ?? paire(T, p.W, (x) => a(0, x));
  if (!ligne) {
    let mieux: { q: Pt; d: number } | null = null;
    // Sur un axe de la table : ailleurs, un spot seul a l'air posé au hasard.
    for (const [k, ou] of [[S, (x: number) => a(x, 0)], [T, (x: number) => a(0, x)]] as const) {
      for (let x = -k; x <= k + 1e-6; x += 0.05) if (libre(ou(x)) && (!mieux || Math.abs(x) < mieux.d - 1e-6)) mieux = { q: ou(x), d: Math.abs(x) };
    }
    if (!mieux) return null;
    ligne = [mieux.q];
  }
  const points = spots(l, [ligne], 'tache');
  if (!points) return null;
  const ilot = b.quoi === 'ilot';
  const quoi = ilot ? 'l’îlot' : 'la table';
  const pales = l.obstacles.some((o) => o.kind === 'ventilateur' && dist(o.at, p.c) < R.LIBRE.ventilateur + 0.5);
  return {
    cle: `T:${b.quoi}${b.poids < 1 ? '2' : ''}:spots`, genre: 'T', famille: ilot ? 'ilot' : 'table', points, soin: 0.9, besoin: b, boite: p.m.boite,
    nom: `${points.length > 1 ? 'deux spots' : 'un spot'} sur ${quoi}`,
    phrase: `${points.length > 1 ? 'deux spots' : 'un spot'} au-dessus de ${quoi}${pales ? ', à l’écart du ventilateur' : ''}`,
  };
}

function spots(l: Lecture, lignes: Pt[][], couche: Couche, role: 'spot' | 'spotMur' = 'spot'): P[] | null {
  const c = luminaire(l, role);
  if (!c) return null;
  const longX = larg(l.Z) >= prof(l.Z);
  return lignes.flatMap((ligne) => {
    rang += 1;
    const [a, b] = [ligne[0], ligne[ligne.length - 1]];
    const surX = ligne.length > 1 && Math.abs(b.x - a.x) >= Math.abs(b.z - a.z);
    return ligne.map((at): P => ({ ...point('spot', at, c, couche, role), ...(ligne.length > 1 ? { rang, axe: surX === longX ? 'longueur' : 'largeur' } : {}) }));
  });
}

// ------------------------------------------------------- un rang, bien réparti

interface Rang {
  v: number[];
  cout: number;
}

/** Presque sur un axe : le pire des défauts d'alignement. De 0 (rien à dire) à 1. */
export function presque(ecart: number): number {
  const e = Math.abs(ecart);
  return e < 0.03 || e > 0.34 ? 0 : e < 0.2 ? 1 : (0.34 - e) / 0.14;
}
/** Ce que vaut un rang devant les axes : dessus ou symétrique, c'est gagné ; à côté, c'est raté. */
function devantLesAxes(v: number[], axes: Axe[]): number {
  let cout = 0;
  for (const a of axes) {
    if (v.length === 0) continue;
    const symetrique = v.every((p) => v.some((q) => Math.abs(p + q - 2 * a.v) < 0.04));
    const e = Math.min(...v.map((p) => Math.abs(p - a.v)));
    cout += symetrique ? -0.3 * a.force : e < 0.03 ? -0.12 * a.force : presque(e) * 0.22 * a.force;
  }
  return cout;
}

/** Les façons de mettre `n` points sur chaque bande, la meilleure d'abord. */
function rangs(l: Lecture, cle: 'x' | 'z', bandes: [number, number][], n: number[], travers: [number, number], imposes: number[][] = []): Rang[] {
  const axes = l.axes.filter((a) => a.cle === cle && a.a > travers[0] && a.de < travers[1]);
  const out: Rang[] = [];
  const L = bandes[bandes.length - 1][1] - bandes[0][0];
  const marge = Math.min(R.MUR_MIN, L / (2 * Math.max(1, n.reduce((a, b) => a + b, 0))));
  const garde = (v: number[], base: number) => {
    if (v[0] < bandes[0][0] + marge - 0.01 || v[v.length - 1] > bandes[bandes.length - 1][1] - marge + 0.01) return;
    out.push({ v, cout: base + devantLesAxes(v, axes) });
  };
  if (bandes.length === 1) {
    const [a, b] = bandes[0];
    const c0 = (a + b) / 2;
    const s0 = (b - a) / n[0];
    const centres = [c0, ...axes.map((x) => x.v).filter((v) => Math.abs(v - c0) > 0.02 && Math.abs(v - c0) < Math.min(0.75, L * 0.17))];
    for (const c of new Set(centres)) for (const k of n[0] === 1 ? [1] : [1, 0.93, 1.07, 0.86, 1.14, 0.8]) {
      garde(Array.from({ length: n[0] }, (_, i) => c + (i - (n[0] - 1) / 2) * s0 * k), Math.abs(k - 1) * 0.9 + (Math.abs(c - c0) / L) * 1.6);
    }
    // La rangée d'une autre couche (le plan de travail) donne ses colonnes : l'œil les suit.
    for (const v of imposes) if (v.length === n[0]) garde(v, 0.02 + (Math.abs(v.reduce((x, y) => x + y, 0) / v.length - c0) / L) * 1.6);
  } else {
    const pas = bandes.map(([a, b], i) => (b - a) / n[i]);
    const inegal = Math.max(...pas) / Math.min(...pas) - 1;
    for (const k of [1, 0.93, 0.86]) garde(bandes.flatMap(([a, b], i) => repartis(a, b, n[i]).map((v) => (a + b) / 2 + (v - (a + b) / 2) * k)), (1 - k) * 0.9 + inegal * 0.35);
  }
  return out.sort((a, b) => a.cout - b.cout).slice(0, 5);
}

/** Combien de points sur une longueur : l'écart du métier, et son petit jeu. */
const combien = (L: number, max: number) => Math.max(1, Math.ceil(L / (max * R.JEU_ECART) - 0.01));

/** LES BANDES d'une pièce : là où ses parties commencent et finissent, une fois les redents de moins de 90 cm oubliés. */
function bandesDe(zones: Zone[], cle: 'x' | 'z'): [number, number][] {
  const v = zones.flatMap((z) => (cle === 'x' ? [z.x0, z.x1] : [z.z0, z.z1])).sort((a, b) => a - b);
  const [a, b] = [v[0], v[v.length - 1]];
  const bords = [a];
  for (const x of v) if (x - bords[bords.length - 1] >= 0.9 && b - x >= 0.9) bords.push(x);
  bords.push(b);
  return bords.slice(1).map((x, i) => [bords[i], x]);
}

interface Trame {
  lignes: Pt[][];
  nx: number;
  nz: number;
  soin: number;
  pas: number;
  /** Des places laissées libres : une armoire, un oreiller. */
  ote: number;
}

/**
 * LA TRAME sur des parties de la pièce : `mx`, `mz`, combien de points par
 * bande. Une place prise (armoire, oreiller, détecteur) se laisse vide avec son
 * vis-à-vis ; si l'on ne peut pas garder la symétrie, la trame n'existe pas.
 */
function trameSur(l: Lecture, zones: Zone[], bx: [number, number][], bz: [number, number][], mx: number[], mz: number[], imposes: { x: number[][]; z: number[][] }, permis: (p: Pt) => boolean = () => true): Trame | null {
  const X = rangs(l, 'x', bx, mx, [bz[0][0], bz[bz.length - 1][1]], imposes.x);
  const Z = rangs(l, 'z', bz, mz, [bx[0][0], bx[bx.length - 1][1]], imposes.z);
  const paires = X.flatMap((x) => Z.map((z) => ({ x, z, cout: x.cout + z.cout }))).sort((a, b) => a.cout - b.cout);
  let mieux: { t: Trame; cout: number } | null = null;
  for (const { x, z, cout } of paires.slice(0, 14)) {
    if (mieux && cout >= mieux.cout) break;
    const dedans = (p: Pt) => zones.some((q) => p.x > q.x0 - 0.02 && p.x < q.x1 + 0.02 && p.z > q.z0 - 0.02 && p.z < q.z1 + 0.02);
    const etat = x.v.map((px) => z.v.map((pz) => {
      const p = { x: px, z: pz };
      return !dedans(p) ? 'dehors' : tient(l, p, 'spot') && permis(p) && !(l.piece.usage === 'chambre' && dansLesYeux(l, p) === 'lit') ? 'bon' : 'pris';
    }));
    const [nx, nz] = [x.v.length, z.v.length];
    let pris = etat.flat().filter((e) => e === 'pris').length;
    const total = etat.flat().filter((e) => e !== 'dehors').length;
    let ote = 0;
    if (pris) {
      if (pris > total * 0.34) continue;
      // Fermer le trou par symétrie, dans le sens qui coûte le moins.
      const copie = (mir: (i: number, j: number) => [number, number]) => {
        const e = etat.map((r) => [...r]);
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (etat[i][j] === 'pris') { const [a, b] = mir(i, j); if (e[a][b] === 'bon') e[a][b] = 'pris'; }
        return e;
      };
      const choix = [copie((i, j) => [nx - 1 - i, j]), copie((i, j) => [i, nz - 1 - j])]
        .map((e) => ({ e, n: e.flat().filter((k) => k === 'pris').length })).sort((a, b) => a.n - b.n)[0];
      if (choix.n > total * 0.4 || total - choix.n < 2) continue;
      choix.e.forEach((r, i) => r.forEach((k, j) => (etat[i][j] = k)));
      pris = choix.n;
      ote = pris;
    }
    const c = cout + ote * 0.09;
    if (mieux && c >= mieux.cout) continue;
    const bon = (i: number, j: number) => etat[i][j] === 'bon';
    const surX = bx.reduce((s, b) => s + b[1] - b[0], 0) >= bz.reduce((s, b) => s + b[1] - b[0], 0);
    const lignes = (surX ? z.v.map((pz, j) => x.v.flatMap((px, i) => (bon(i, j) ? [{ x: px, z: pz }] : []))) : x.v.map((px, i) => z.v.flatMap((pz, j) => (bon(i, j) ? [{ x: px, z: pz }] : [])))).filter((r) => r.length);
    const tous = lignes.flat();
    if (tous.length === 0 || tous.some((p, i) => tous.some((q, j) => j > i && dist(p, q) < 0.7))) continue;
    const v = surX ? x.v : z.v;
    const w = surX ? z.v : x.v;
    mieux = { cout: c, t: { lignes, nx: v.length, nz: w.length, soin: borne(1 - Math.max(0, c) * 1.3, 0, 1), pas: v.length > 1 ? v[1] - v[0] : w.length > 1 ? w[1] - w[0] : 0, ote } };
  }
  return mieux?.t ?? null;
}

// ------------------------------------------------ couvrir n'importe quelle forme

/**
 * COUVRIR LA PIÈCE : le moins de points possible pour que chaque endroit en ait
 * un à moins de `rayon`. On prend le point qui éclaire le plus de ce qui reste
 * sombre ; puis chacun glisse au milieu de SA part de la pièce, ce qui égalise
 * les écarts tout seul ; enfin, ce qui est presque aligné s'aligne.
 */
function couvrir(l: Lecture, genre: 'spot' | 'plafonnier', rayon: number, diametre: number, max: number): Pt[] | null {
  const xs = l.contour.map((p) => p.x);
  const zs = l.contour.map((p) => p.z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const grille = (pas: number) => {
    // Un nombre impair : le milieu d'une pièce étroite en fait partie.
    const [nx, nz] = [x1 - x0, z1 - z0].map((L) => 2 * Math.max(1, Math.round(L / pas / 2)) + 1);
    return Array.from({ length: nx * nz }, (_, k) => ({ x: x0 + ((x1 - x0) * ((k % nx) + 0.5)) / nx, z: z0 + ((z1 - z0) * (Math.floor(k / nx) + 0.5)) / nz }));
  };
  // Un placard, un palier encombré : on se serre, sans jamais toucher.
  const essai = (q: Lecture) => grille(borne(Math.sqrt(l.aire / 160), 0.14, 0.5)).filter((p) => tient(q, p, genre, diametre) && !(genre === 'spot' && l.piece.usage === 'chambre' && dansLesYeux(l, p) === 'lit'));
  let ou = l;
  let places = essai(l);
  const bon = (p: Pt) => tient(ou, p, genre, diametre) && !(genre === 'spot' && l.piece.usage === 'chambre' && dansLesYeux(l, p) === 'lit');
  const lieux = grille(borne(Math.sqrt(l.aire / 90), 0.2, 0.7)).filter((q) => pointInPolygon(q, l.contour) && !l.hauts.some((m) => pointInPolygon(q, m.coins)) && (!l.enPente || l.hauteurEn(q) > 1.6));
  // Une branche étroite n'aurait aucune place aux distances habituelles : là aussi, on se serre.
  if (!places.length || (l.aire < 60 && lieux.some((q) => !places.some((p) => dist(p, q) < 2)))) places = essai((ou = { ...l, serre: true }));
  if (!lieux.length || !places.length) return null;
  const libre = places.map((p) => Math.min(auBord(p, l.contour), 1));
  let pris: Pt[] = [];
  let sombres = lieux;
  while (sombres.length > lieux.length * 0.05 && pris.length < max) {
    let [mieux, gain] = [null as Pt | null, 0];
    places.forEach((p, i) => {
      if (pris.some((q) => dist(p, q) < 0.95)) return;
      let g = libre[i] * 0.4;
      for (const q of sombres) { const d = dist(p, q); if (d < rayon) g += 1 - 0.35 * (d / rayon) ** 2; }
      if (g > gain) [mieux, gain] = [p, g];
    });
    if (!mieux) break;
    pris.push(mieux);
    sombres = sombres.filter((q) => dist(q, mieux!) >= rayon);
  }
  const proche = (ps: Pt[], q: Pt) => ps.reduce((k, p, i) => (dist(p, q) < dist(ps[k], q) ? i : k), 0);
  for (let tour = 0; tour < 5; tour++) {
    const parts = pris.map(() => ({ x: 0, z: 0, n: 0 }));
    for (const q of lieux) { const t = parts[proche(pris, q)]; t.x += q.x; t.z += q.z; t.n += 1; }
    pris = pris.map((p, i) => {
      if (!parts[i].n) return p;
      const m = { x: parts[i].x / parts[i].n, z: parts[i].z / parts[i].n };
      return bon(m) ? m : places[proche(places, m)];
    });
  }
  for (const cle of ['x', 'z'] as const) {
    const rangees_: Pt[][] = [];
    for (const p of [...pris].sort((a, b) => a[cle] - b[cle])) {
      const r = rangees_[rangees_.length - 1];
      if (r && p[cle] - r[0][cle] < 0.45) r.push(p);
      else rangees_.push([p]);
    }
    const droits = rangees_.flatMap((r) => { const v = r.reduce((t, p) => t + p[cle], 0) / r.length; const d = r.map((p) => ({ ...p, [cle]: v })); return d.every(bon) ? d : r; });
    pris = droits;
  }
  return pris.some((p, i) => pris.some((q, j) => j > i && dist(p, q) < 0.75)) ? null : pris;
}
/** Les pavés d'équerre disent-ils toute la pièce ? Sinon, on la couvre aussi. */
const tordue = (l: Lecture) => l.biais || l.zones.length > 1 || aireDe(l.Z) < l.aire * 0.8;

// ------------------------------------------------------------- S : les spots

/** Combien de lignes, combien par ligne : du plus sobre permis par l'écart à un cran plus serré. */
function densites(bandes: [number, number][], max: number, haut = false): number[][] {
  const n = bandes.map(([a, b]) => combien(b - a, max));
  const plus = (m: number[]) => bandes.map(([a, b], i) => ((b - a) / (m[i] + 1) >= 1 ? m[i] + 1 : m[i]));
  const un = plus(n);
  // De très haut, la lumière se perd : il en faut davantage.
  const suite = haut ? [n, un, plus(un)] : [n, un];
  return suite.filter((m, k) => k === 0 || m.some((v, i) => v !== suite[k - 1][i]));
}

const petits = (n: number) => (n === 1 ? 'un spot' : `${enMots(n)} spots`);

export function lesSpots(l: Lecture, taches: CoucheDeLumiere[]): CoucheDeLumiere[] {
  const out: CoucheDeLumiere[] = [];
  // Dehors, le plafond n'est pas à nous.
  if (l.piece.usage === 'exterieur') return out;
  const max = R.ecartMax(l.H);
  const imposes = { x: [] as number[][], z: [] as number[][] };
  for (const t of taches) if (t.famille === 'plan' && t.points.length > 1) {
    const surX = Math.abs(t.points[0].at.x - t.points[1].at.x) > 0.1;
    imposes[surX ? 'x' : 'z'].push(t.points.map((p) => (surX ? p.at.x : p.at.z)).sort((a, b) => a - b));
  }
  const vues = new Set<string>();
  const ajoute = (t: Trame | null, ou: string, dit?: string) => {
    if (!t) return;
    // Une partie de la pièce oubliée : ce n'est pas un éclairage général.
    if (!ou && zones.some((z) => !t.lignes.some((li) => li.some((p) => pointInZone(p, z, -0.05))))) return;
    const n = t.lignes.flat().length;
    const trace = t.lignes.flat().map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' ');
    if (n > 40 || vues.has(trace)) return;
    vues.add(trace);
    const points = spots(l, t.lignes, 'general');
    if (!points) return;
    const pleine = !t.ote && n === t.nx * t.nz;
    const surX = t.lignes[0].length > 1 ? Math.abs(t.lignes[0][0].x - t.lignes[0][1].x) > 0.1 : larg(l.Z) < prof(l.Z);
    const bout = surX ? t.lignes[0][0].x - Math.min(...l.zones.map((z) => z.x0)) : t.lignes[0][0].z - Math.min(...l.zones.map((z) => z.z0));
    // Une place laissée vide : « un spot tous les 1,64 m » serait faux, et cela se mesure.
    const egal = (d: number) => Math.abs(d - t.pas) < 0.1;
    const rangees = [...new Set(t.lignes.map((li) => (surX ? li[0].z : li[0].x)))].sort((a, b) => a - b);
    // Dans un couloir coudé, on tourne : l'écart vaut aussi pour l'autre branche.
    const egaux = t.lignes.every((li) => li.slice(1).every((p, i) => egal(dist(p, li[i])))) && (l.zones.length === 1 || rangees.slice(1).every((v, i) => egal(v - rangees[i])));
    const moitie = Math.abs(bout - t.pas / 2) < 0.04;
    const nom = n === 1 ? 'un spot au centre' : t.nz === 1 && pleine ? `ligne de ${enMots(n)} spots` : t.nz === 2 && pleine ? `deux lignes de ${enMots(t.nx)} spots` : pleine ? `${enMots(n)} spots réguliers` : `${enMots(n)} spots répartis`;
    out.push({
      cle: `S:${t.nz === 1 ? 'ligne' : 'trame'}${ou}:${n}`, genre: 'S', famille: t.nz === 1 ? 'ligne' : t.nz === 2 ? 'lignes' : 'trame', points, nom, soin: t.soin,
      phrase: dit ?? (n === 1 ? (t.soin > 0.9 ? 'au milieu, à égale distance des murs' : 'dans l’axe de la pièce') : !egaux ? 'bien alignés' : t.pas ? `un spot tous les ${cote(t.pas)}${moitie ? ', la moitié jusqu’au mur' : ''}` : 'bien répartis'),
    });
  };

  // ---- la trame, sur toute la pièce ; puis sans la tête du lit ; puis à côté de la table.
  const zones = l.zones.filter((z, i) => i === 0 || (aireDe(z) >= 1.2 && Math.min(larg(z), prof(z)) >= 0.8));
  const terrains: { zones: Zone[]; ou: string; dit?: string; peu?: boolean }[] = [{ zones, ou: '' }];
  const lit = l.besoins.find((b) => b.quoi === 'dormir');
  const pied = lit && sansOreiller(l, lit);
  if (pied) terrains.push({ zones: [pied, ...zones.slice(1)], ou: '-pied', dit: 'rien au-dessus de l’oreiller', peu: true });
  const table = l.besoins.find((b) => b.plateau && (b.quoi === 'manger' || b.quoi === 'ilot'));
  if (table && zones.length === 1) {
    const reste = aCote(l.Z, table.meuble!.boite);
    if (reste) terrains.push({ zones: [reste], ou: '-reste', dit: 'pour le reste de la pièce', peu: true });
  }
  if (!l.biais) for (const t of terrains) {
    const [bx, bz] = [bandesDe(t.zones, 'x'), bandesDe(t.zones, 'z')];
    const [dx, dz] = [densites(bx, max, l.H > 3.1), densites(bz, max, l.H > 3.1)];
    for (const [i, mx] of dx.entries()) for (const [j, mz] of dz.entries()) {
      if (t.peu && i + j > 1) continue;
      ajoute(trameSur(l, t.zones, bx, bz, mx, mz, imposes), t.ou, t.dit);
    }
    if (t.zones.length > 1) {
      // Les mêmes écarts d'un bout à l'autre, sans regarder où les parties se touchent.
      const [ex, ez]: [number, number][][] = [[[bx[0][0], bx[bx.length - 1][1]]], [[bz[0][0], bz[bz.length - 1][1]]]];
      ajoute(trameSur(l, t.zones, ex, ez, densites(ex, max)[0], densites(ez, max)[0], imposes), t.ou, t.dit);
      ajoute(trameSur(l, t.zones, ex, bz, densites(ex, max)[0], densites(bz, max)[0], imposes), t.ou, t.dit);
      ajoute(trameSur(l, t.zones, bx, ez, densites(bx, max)[0], densites(ez, max)[0], imposes), t.ou, t.dit);
    } else {
      // Une seule ligne dans l'axe : elle suffit à une pièce étroite.
      const surX = larg(t.zones[0]) >= prof(t.zones[0]);
      const etroit = Math.min(larg(t.zones[0]), prof(t.zones[0]));
      if (etroit <= 3.1) for (const n of densites(surX ? bx : bz, max * 0.9)) ajoute(trameSur(l, t.zones, bx, bz, surX ? n : [1], surX ? [1] : n, imposes), t.ou, t.dit);
      // Une très petite pièce : un seul point y suffit.
      if (aireDe(t.zones[0]) < 5) ajoute(trameSur(l, t.zones, bx, bz, [1], [1], imposes), t.ou, t.dit);
      // Les grands volumes : un écart de deux mètres, moins de points.
      if (l.H >= 2.8 || aireDe(t.zones[0]) > 30) ajoute(trameSur(l, t.zones, bx, bz, [combien(larg(t.zones[0]), max + 0.35)], [combien(prof(t.zones[0]), max + 0.35)], imposes), t.ou, t.dit);
    }
  }

  // ---- les paires serrées, à 20 cm.
  const doubles = (t: Trame): Trame | null => {
    const lignes = t.lignes.map((li) => {
      const surX = li.length > 1 ? Math.abs(li[0].x - li[1].x) > 0.1 : larg(l.Z) >= prof(l.Z);
      return li.flatMap((p) => [-1, 1].map((s) => (surX ? { x: p.x + (s * R.PAIRE) / 2, z: p.z } : { x: p.x, z: p.z + (s * R.PAIRE) / 2 })));
    });
    return lignes.flat().every((p) => tient(l, p, 'spot')) ? { ...t, lignes } : null;
  };
  if (!l.biais) for (const t of terrains.slice(0, pied ? 2 : 1)) {
    const [bx, bz] = [bandesDe(t.zones, 'x'), bandesDe(t.zones, 'z')];
    const u = trameSur(l, t.zones, bx, bz, densites(bx, max + 0.25)[0], densites(bz, max + 0.25)[0], imposes);
    const d = u && doubles(u);
    const n = d ? d.lignes.flat().length / 2 : 0;
    const points = d && n <= 12 ? spots(l, d.lignes, 'general') : null;
    if (points) out.push({ cle: `S:paires${t.ou}:${n}`, genre: 'S', famille: 'paires', points, soin: d!.soin, nom: n === 1 ? 'une paire de spots' : `${enMots(n)} paires de spots`, phrase: `deux spots à 20 cm l’un de l’autre${n > 1 ? ', bien alignés' : ''}` });
  }

  // ---- un par angle, puis tout le tour.
  const seul = l.zones.length === 1 && !l.biais && l.contour.length <= 5 && aireDe(l.Z) > l.aire * 0.72;
  const Z = l.Z;
  const bord: Pt[] = seul || (l.zones.length === 1 && aireDe(Z) > l.aire * 0.85) ? [{ x: Z.x0, z: Z.z0 }, { x: Z.x1, z: Z.z0 }, { x: Z.x1, z: Z.z1 }, { x: Z.x0, z: Z.z1 }] : l.contour;
  if (!l.enPente) {
    const petit = Math.min(larg(Z), prof(Z));
    for (const m of [borne(petit * 0.22, R.ANGLE.min, R.ANGLE.max), 0.7, 0.9, 0.6, 1]) {
      const c = lesAngles(bord, m);
      if (!c || c.length < 3 || c.length > 6 || c.some((p, i) => dist(p, c[(i + 1) % c.length]) < 1) || l.aire / c.length > 6.5 || petit < 2.1) continue;
      if (!c.every((p) => tient(l, p, 'spot') && dansLesYeux(l, p) !== 'lit')) continue;
      const points = spots(l, c.length === 4 && bord.length === 4 ? [[c[0], c[1]], [c[3], c[2]]] : c.map((p) => [p]), 'general');
      if (points) out.push({ cle: `S:angles:${c.length}`, genre: 'S', famille: 'angles', points, soin: 1, nom: 'un spot par angle', phrase: `un spot dans chaque angle, à ${cote(m)} des murs` });
      break;
    }
    if (petit >= 2.9 && l.aire <= 60) for (const m of [0.7, 0.8, 0.6]) {
      const tour = leTour(bord, m, max);
      if (!tour || tour.length < 5 || !tour.every((p) => tient(l, p, 'spot') && (l.piece.usage !== 'chambre' || dansLesYeux(l, p) !== 'lit')) || tour.some((p, i) => tour.some((q, j) => j > i && dist(p, q) < 0.7))) continue;
      const lignes = enLignes(tour);
      const points = spots(l, lignes, 'general');
      if (points) out.push({ cle: `S:pourtour:${tour.length}`, genre: 'S', famille: 'pourtour', points, soin: 0.95, nom: 'spots tout autour', phrase: `des spots tout autour, à ${cote(m)} des murs` });
      break;
    }
  }
  // Une pièce sans équerre : on suit ses murs, ou l'on tourne autour de son milieu.
  if (l.biais) {
    const c = poleDe({ contour: l.contour, depart: milieu(Z) });
    const r = auBord(c, l.contour);
    for (const n of [1, 2, 3, 4, 6]) {
      const rayon = n === 1 ? 0 : borne(r * 0.55, 0.45, 1.3);
      const pts = Array.from({ length: n }, (_, i) => ({ x: c.x + rayon * Math.cos(((i + 0.5) * 2 * Math.PI) / n), z: c.z + rayon * Math.sin(((i + 0.5) * 2 * Math.PI) / n) }));
      if (n > 1 && (2 * rayon * Math.sin(Math.PI / n) < 0.75 || rayon + 0.35 > r) || !pts.every((p) => tient(l, p, 'spot'))) continue;
      const points = spots(l, n === 2 ? [pts] : pts.map((p) => [p]), 'general');
      if (points) out.push({ cle: `S:rond:${n}`, genre: 'S', famille: 'ligne', points, soin: 0.9, nom: n === 1 ? 'un spot au centre' : `${petits(n)} en rond`, phrase: n === 1 ? 'au point le plus loin des murs' : 'en cercle autour du milieu de la pièce' });
    }
    for (const m of [0.8, 0.95, 0.7]) {
      const c2 = lesAngles(l.contour, m, 0.6);
      if (!c2 || c2.length < 3 || c2.length > 7 || !c2.every((p) => tient(l, p, 'spot')) || c2.some((p, i) => c2.some((q, j) => j > i && dist(p, q) < 0.8))) continue;
      const milieuPlein = c2.every((p) => dist(p, c) > 1.1) && tient(l, c, 'spot');
      const pts = milieuPlein ? [...c2, c] : c2;
      const points = spots(l, pts.map((p) => [p]), 'general');
      if (points) out.push({ cle: `S:suivi:${pts.length}`, genre: 'S', famille: 'trame', points, soin: 0.9, nom: `${enMots(pts.length)} spots répartis`, phrase: 'ils suivent la forme de la pièce' });
      break;
    }
  }
  // ---- la pièce couverte, quelle que soit sa forme.
  // … seulement si elle ne se met pas en rangs : à côté de vrais rangs, des spots semés font désordre.
  // Une grande pièce sans équerre n'a que ses ronds, six spots au plus : trop peu pour elle.
  const enRangs = out.filter((c) => c.famille !== 'angles' && c.famille !== 'paires').length;
  if (enRangs === 0 || (tordue(l) && enRangs < 2) || (l.biais && l.aire > 30)) for (const k of [0.72, 0.95]) {
    const pts = couvrir(l, 'spot', max * k, 0.1, 24);
    const points = pts && spots(l, pts.map((p) => [p]), 'general');
    if (points) out.push({ cle: `S:suit:${points.length}`, genre: 'S', famille: points.length > 1 ? 'trame' : 'ligne', points, soin: l.biais ? 0.85 : 0.7, nom: points.length > 1 ? `${enMots(points.length)} spots répartis` : 'un spot au centre', phrase: points.length > 1 ? 'ils suivent la forme de la pièce' : 'à la meilleure place libre' });
  }
  // Deux trames de même nombre ne sont pas la même : la clé les sépare.
  return out.map((c, i) => ({ ...c, cle: `${c.cle}:${i}` }));
}

/** Les points d'un tour, rangés par lignes droites : un rang se déplace d'un bloc. */
function enLignes(pts: Pt[]): Pt[][] {
  const reste = [...pts];
  const out: Pt[][] = [];
  while (reste.length) {
    const p = reste[0];
    const h = reste.filter((q) => Math.abs(q.z - p.z) < 0.02);
    const v = reste.filter((q) => Math.abs(q.x - p.x) < 0.02);
    const li = h.length >= v.length ? h.sort((a, b) => a.x - b.x) : v.sort((a, b) => a.z - b.z);
    li.forEach((q) => reste.splice(reste.indexOf(q), 1));
    out.push(li);
  }
  return out;
}

/** Les angles sortants d'un contour, ramenés de `m` vers l'intérieur. */
function lesAngles(contour: Pt[], m: number, cote_ = 1): Pt[] | null {
  const n = contour.length;
  const dedans = rubanPeripherique(contour, m);
  if (!dedans) return null;
  const signe = Math.sign(contour.reduce((s, p, i) => s + p.x * contour[(i + 1) % n].z - contour[(i + 1) % n].x * p.z, 0));
  return dedans.filter((q, i) => {
    const [a, b] = [dedans[(i + dedans.length - 1) % dedans.length], dedans[(i + 1) % dedans.length]];
    const [L1, L2] = [dist(a, q), dist(q, b)];
    if (Math.min(L1, L2) < cote_ * 0.6 || !pointInPolygon(q, contour)) return false;
    // Un angle qui tourne d'au moins trente degrés, vers l'intérieur.
    return (((q.x - a.x) * (b.z - q.z) - (q.z - a.z) * (b.x - q.x)) / (L1 * L2)) * signe > 0.5;
  });
}

/** Des points à écarts égaux sur chaque côté du tour ; un tour rond se parcourt d'un trait. */
function leTour(contour: Pt[], m: number, max: number): Pt[] | null {
  const t = rubanPeripherique(contour, m);
  if (!t || t.length > 8) return null;
  const out: Pt[] = [];
  for (let i = 0; i < t.length; i++) {
    const [a, b] = [t[i], t[(i + 1) % t.length]];
    const L = dist(a, b);
    if (L < 0.8) return null;
    const n = combien(L, max);
    for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  return out;
}

/** LE PLAFOND SANS LA TÊTE DU LIT : couché, on n'a pas de spot dans les yeux. */
function sansOreiller(l: Lecture, lit: Besoin): Zone | null {
  const { a, n } = lit.meuble!.dos!;
  const z = { ...l.Z };
  const m = 1.15;
  if (n.x > 0.95) z.x0 = Math.max(z.x0, a.x + m);
  else if (n.x < -0.95) z.x1 = Math.min(z.x1, a.x - m);
  else if (n.z > 0.95) z.z0 = Math.max(z.z0, a.z + m);
  else if (n.z < -0.95) z.z1 = Math.min(z.z1, a.z - m);
  else return null;
  return larg(z) >= 1 && prof(z) >= 1 && aireDe(z) < aireDe(l.Z) - 0.5 ? z : null;
}

/** Ce qui reste du pavé une fois le repas éclairé : le plus grand morceau à côté. */
function aCote(z: Zone, b: Zone, jeu = 0.35): Zone | null {
  return [{ ...z, x1: b.x0 - jeu }, { ...z, x0: b.x1 + jeu }, { ...z, z1: b.z0 - jeu }, { ...z, z0: b.z1 + jeu }]
    .filter((q) => larg(q) >= 1.5 && prof(q) >= 1.5).sort((p, q) => aireDe(q) - aireDe(p))[0] ?? null;
}

// ------------------------------------------------ V : le point qu'on regarde

/** Jusqu'où descend une suspension sous laquelle on passe : 2,10 m sous elle, plus dans un grand volume. */
export const descenteLibre = (H: number): number => (H <= 2.9 ? Math.min(0.75, H - R.PASSAGE) : borne(H * 0.42 - 0.45, 0.75, 2.5));

/** Où mettre UN point dans un pavé : son milieu, ou l'axe voisin qui commande. */
function unPoint(l: Lecture, z: Zone, bon: (p: Pt) => boolean): { at: Pt; cout: number } | null {
  if (l.biais && z === l.Z) {
    const at = poleDe({ contour: l.contour, depart: milieu(z) });
    return bon(at) ? { at, cout: 0 } : null;
  }
  const X = rangs(l, 'x', [[z.x0, z.x1]], [1], [z.z0, z.z1]);
  const Z = rangs(l, 'z', [[z.z0, z.z1]], [1], [z.x0, z.x1]);
  // À moitié sur le lit : son axe est là, à côté, et c'est lui qu'on regarde couché.
  const deTravers = (p: Pt) => l.besoins.some((b) => b.quoi === 'manger' && pointInZone(p, b.meuble!.boite, -0.2) && dist(p, b.c) > 0.05) || l.meubles.some((m) => m.category === 'bed' && m.dos && pointInPolygon(p, m.coins) && Math.abs(contreLeMur(m.dos, p).t - contreLeMur(m.dos, { x: m.cx, z: m.cz }).t) > 0.05) ? 0.3 : 0;
  const c = X.flatMap((x) => Z.map((k) => ({ at: { x: x.v[0], z: k.v[0] }, cout: x.cout + k.cout + deTravers({ x: x.v[0], z: k.v[0] }) }))).sort((a, b) => a.cout - b.cout);
  return c.find((p) => bon(p.at)) ?? null;
}

/** Au-dessus d'une table où l'on mange (ou de la table basse : `basse`), mais pas à son milieu. */
export const aMoitieSurLeRepas = (l: Lecture, p: Pt, rayon: number, sauf?: Besoin, basse = false) => l.meubles.some((m) => {
  if (m.category !== 'table' || (m.haut < 0.6) !== basse || m.haut > 1.15 || m.bas > 0.4 || m === sauf?.meuble) return false;
  const [c, s] = [Math.cos(m.yaw), Math.sin(m.yaw)];
  const v = { x: p.x - m.cx, z: p.z - m.cz };
  return Math.hypot(v.x, v.z) > 0.05 && Math.abs(v.x * c + v.z * s) < m.width / 2 + rayon + 0.1 && Math.abs(v.z * c - v.x * s) < m.depth / 2 + rayon + 0.1;
});

export function lesVedettes(l: Lecture): CoucheDeLumiere[] {
  const out: CoucheDeLumiere[] = [];
  const u = l.piece.usage;
  if (u === 'exterieur') return out;
  const parties = l.biais ? [l.Z] : l.zones.filter((z, i) => i === 0 || (aireDe(z) >= 2 && Math.min(larg(z), prof(z)) >= 0.8));
  const taille = (z: Zone) => (larg(z) + prof(z)) * R.DIAMETRE_CENTRE;
  // Sous un plafond très haut, la lampe descend partout où l'on peut : collée là-haut, elle n'éclaire plus rien.
  const pend = l.H - R.PASSAGE >= 0.35 && !humide(l) && (l.H >= 3.2 || (!SERVICE.includes(u) && u !== 'cuisine'));
  for (const genre of pend ? (['suspension', 'plafonnier'] as const) : (['plafonnier'] as const)) {
    const points: P[] = [];
    let cout = 0;
    // Dans un couloir coudé, les plafonniers sont les mêmes : la taille de la plus grande partie, si la plus étroite l'admet.
    const plat = Math.min(Math.max(...parties.map(taille)) * 0.85, ...parties.map((z) => Math.min(larg(z), prof(z)) * 0.35));
    for (const z of parties) {
      const suspendu = genre === 'suspension' && aireDe(z) >= (l.H >= 3.2 ? 1.6 : 5);
      const long = Math.max(larg(z), prof(z)) / Math.min(larg(z), prof(z));
      const role = suspendu ? 'centre' : 'plafonnier';
      const voulu: Voulu = suspendu ? { taille: taille(z), descente: descenteLibre(l.H) } : { taille: plat };
      const f = luminaire(l, role, voulu);
      if (!f) return out;
      // Un long pavé en veut plusieurs, sur une ligne.
      const n = suspendu && long < 1.9 ? 1 : Math.max(1, Math.round(Math.max(larg(z), prof(z)) / (long > 1.8 ? 3 : 4.4)));
      if (n === 1) {
        const p = unPoint(l, z, (q) => tient(l, q, suspendu ? 'suspension' : 'plafonnier', Math.max(f.d, voulu.taille!)));
        if (!p) { points.length = 0; break; }
        // Au milieu de la table où l'on mange : c'est la lampe de la table, à sa hauteur à elle.
        if (suspendu && l.besoins.some((b) => b.quoi === 'manger' && dist(p.at, b.c) < 0.05)) { points.length = 0; break; }
        // À cheval sur la table basse : ni dessus, ni dégagée. Celle du salon, juste au-dessus, prend sa place.
        if (suspendu && l.besoins.some((b) => b.quoi === 'salon') && aMoitieSurLeRepas(l, p.at, f.d / 2, undefined, true)) { points.length = 0; break; }
        cout += Math.max(0, p.cout);
        points.push(point('dcl', p.at, f, 'general', role, voulu));
      } else {
        const surX = larg(z) >= prof(z);
        const m = milieu(z);
        const pts = repartis(surX ? z.x0 : z.z0, surX ? z.x1 : z.z1, n).map((v) => (surX ? { x: v, z: m.z } : { x: m.x, z: v }));
        if (!pts.every((q) => tient(l, q, suspendu ? 'suspension' : 'plafonnier', Math.max(f.d, voulu.taille!)))) { points.length = 0; break; }
        rang += 1;
        points.push(...pts.map((q) => ({ ...point('dcl', q, f, 'general', role, voulu), rang })));
      }
    }
    if (points.length === 0 || points.length > 8) continue;
    const n = points.length;
    const mot = genre === 'suspension' ? 'suspension' : 'plafonnier';
    out.push({
      cle: `V:${genre}:${n}`, genre: 'V', famille: 'centre', points, soin: borne(1 - cout, 0, 1),
      nom: n > 1 ? `${enMots(n)} ${mot}s` : genre === 'suspension' ? 'une suspension au centre' : 'un plafonnier au centre',
      phrase: n > 1 ? (parties.length > 1 ? 'chaque partie de la pièce a sa lumière' : 'alignés dans l’axe de la pièce') : genre === 'suspension' ? (l.besoins.some((b) => b.quoi === 'dormir' && pointInPolygon(points[0].at, b.meuble!.coins)) ? 'dans l’axe du lit' : 'au milieu, assez haute pour passer dessous') : 'collé au plafond, rien ne dépasse',
    });
  }
  // Une grande salle : des plafonniers en rangs, plutôt que trente spots.
  if (l.aire > 24 && !l.biais && l.zones.length === 1) {
    const voulu: Voulu = { taille: 0.45 };
    const f = luminaire(l, 'plafonnier', voulu);
    const t = f && trameSur(l, l.zones, [[l.Z.x0, l.Z.x1]], [[l.Z.z0, l.Z.z1]], [combien(larg(l.Z), 3)], [combien(prof(l.Z), 3)], { x: [], z: [] }, (p) => tient(l, p, 'plafonnier', f.d));
    if (f && t && t.nx > 1 && t.nz > 1) {
      const points = t.lignes.flatMap((li) => { rang += 1; const g = rang; return li.map((p) => ({ ...point('dcl', p, f, 'general', 'plafonnier', voulu), rang: g })); });
      out.push({ cle: `V:plafonnier:rangs${points.length}`, genre: 'V', famille: 'centre', points, soin: t.soin, nom: `${enMots(points.length)} plafonniers en rangs`, phrase: t.ote ? 'bien alignés' : `un tous les ${cote(t.pas)}, bien alignés` });
    }
  }
  // Une forme tordue, un plafond encombré : là où il y a de la place, autant qu'il en faut.
  // Au milieu, un ventilateur : une lampe à côté de lui aurait l'air oubliée.
  if (!l.obstacles.some((o) => o.kind === 'ventilateur') && (!out.length || tordue(l))) for (const genre of pend && l.H >= 3.2 ? (['plafonnier', 'suspension'] as const) : (['plafonnier'] as const)) {
    const petit = Math.min(taille(l.Z) * 0.85, 0.45);
    for (const t of [petit, 0.24]) {
      const voulu: Voulu = genre === 'suspension' ? { taille: Math.max(0.35, t), descente: descenteLibre(l.H) } : { taille: t };
      const role = genre === 'suspension' ? 'centre' : 'plafonnier';
      const f = luminaire(l, role, voulu);
      const pts = f && couvrir(l, genre === 'suspension' ? 'plafonnier' : genre, 2.4, f.d, 8);
      // Au coin du lit quand une autre tient déjà son axe : l'œil ne voit que l'écart.
      if (out.length && pts?.some((p) => l.meubles.some((m) => m.category === 'bed' && m.dos && pointInPolygon(p, m.coins) && Math.abs(contreLeMur(m.dos, p).t - contreLeMur(m.dos, { x: m.cx, z: m.cz }).t) > 0.05))) continue;
      if (!pts || !f || (genre === 'suspension' && !pts.every((p) => tient(l, p, 'suspension', f.d)))) continue;
      const n = pts.length;
      const mot = genre === 'suspension' ? 'suspension' : 'plafonnier';
      out.push({ cle: `V:${genre}:libre${n}`, genre: 'V', famille: 'centre', points: pts.map((p) => point('dcl', p, f, 'general', role, voulu)), soin: 0.85, nom: n > 1 ? `${enMots(n)} ${mot}s` : genre === 'suspension' ? 'une suspension' : 'un plafonnier', phrase: n > 1 ? 'chaque partie de la pièce a sa lumière' : 'à la meilleure place libre' });
      break;
    }
  }
  // Le salon : au-dessus de sa table basse.
  const salon = l.besoins.find((b) => b.quoi === 'salon');
  if (pend && salon) {
    const voulu = { taille: borne(taille(l.Z) * 0.8, 0.35, 0.6), descente: descenteLibre(l.H) };
    const f = luminaire(l, 'centre', voulu);
    if (f && tient(l, salon.c, 'suspension', f.d, true) && !aMoitieSurLeRepas(l, salon.c, f.d / 2)) {
      out.push({ cle: 'V:salon', genre: 'V', famille: 'salon', points: [point('dcl', salon.c, f, 'general', 'centre', voulu)], soin: 1, besoin: salon, nom: 'suspension au salon', phrase: 'une suspension au-dessus du salon' });
    }
  }
  // Un rail, un trait de lumière : dans l'axe d'un pavé tout en longueur ou d'une pièce où l'on travaille.
  const z = l.Z;
  const surX = larg(z) >= prof(z);
  const L = surX ? larg(z) : prof(z);
  if (!l.biais && l.zones.length === 1 && !l.enPente && L >= 1.8 && Math.min(larg(z), prof(z)) <= 4.2) {
    const m = milieu(z);
    const traverse = rangs(l, surX ? 'z' : 'x', [surX ? [z.z0, z.z1] : [z.x0, z.x1]], [1], surX ? [z.x0, z.x1] : [z.z0, z.z1])[0]?.v[0] ?? (surX ? m.z : m.x);
    const c = surX ? { x: m.x, z: traverse } : { x: traverse, z: m.z };
    const bouts = (t: number) => [-1, -0.5, 0, 0.5, 1].map((s) => (surX ? { x: c.x + (s * t) / 2, z: c.z } : { x: c.x, z: c.z + (s * t) / 2 }));
    const voulu = { taille: Math.min(L * 0.6, 3), angle: surX ? 0 : Math.PI / 2 };
    const f = ['sejour', 'cuisine', 'bureau', 'circulation', 'autre'].includes(u) && l.enfant === false ? luminaire(l, 'rail', voulu) : null;
    if (f && bouts(f.d).every((p) => tient(l, p, 'spot')) && (u !== 'chambre')) {
      out.push({ cle: 'V:rail', genre: 'V', famille: 'rail', points: [point('dcl', c, f, 'general', 'rail', voulu)], soin: 0.95, nom: 'un rail de spots', phrase: `${cote(f.d)} de rail : chaque spot se tourne où vous voulez` });
    }
    const t = ['cuisine', 'bureau', 'circulation', 'autre', 'sdb'].includes(u) ? luminaire(l, 'trait') : null;
    const long = Math.round(Math.min(L * 0.62, 4) * 20) / 20;
    const pts = bouts(long);
    if (t && pts.every((p) => tient(l, p, 'spot'))) {
      out.push({ cle: 'V:trait', genre: 'V', famille: 'trait', points: [{ ...point('led', pts[0], t, 'general', 'trait'), trace: [pts[0], pts[4]] }], soin: 0.95, nom: 'une ligne lumineuse', phrase: `${cote(long)} de lumière au plafond, dans l’axe` });
    }
  }
  return out;
}

// -------------------------------------------------------------- T : les tâches

/**
 * AU-DESSUS D'UNE TABLE, on ne passe pas : la lampe suit la table. Une table
 * haute contre le mur a son milieu à trente centimètres de lui ; il suffit que
 * la lampe ne le touche pas.
 */
export const surTable = (l: Lecture): Lecture => (l.serre ? l : { ...l, serre: true });

/** AU-DESSUS D'UN PLATEAU : une, deux, trois suspensions, ou une barre. */
function surLePlateau(l: Lecture, b: Besoin, quoi: 1 | 2 | 3 | 'barre', reduite = 1): CoucheDeLumiere | null {
  const p: Plateau = b.plateau!;
  const ilot = b.quoi === 'ilot';
  // Sous un plafond de deux mètres, la lampe n'a plus la place de son fil : elle descend de quelques centimètres de plus.
  const dessus = borne(l.H - p.m.haut - 0.45, 0.55, ilot || p.m.haut > 0.95 ? R.AU_DESSUS_ILOT : R.AU_DESSUS_TABLE);
  const descente = l.H - p.m.haut - dessus;
  if (descente < 0.35) return null;
  const angle = Math.atan2(p.u.z, p.u.x);
  const ou = ilot ? 'l’îlot' : b.quoi === 'travailler' ? 'le bureau' : 'la table';
  const base = { genre: 'T' as const, famille: (ilot ? 'ilot' : b.quoi === 'travailler' ? 'bureau' : 'table') as Famille, besoin: b, boite: p.m.boite, soin: 1, phrase: `à ${cote(dessus)} au-dessus ${ilot ? 'du plan' : b.quoi === 'travailler' ? 'du bureau' : 'de la table'}` };
  const ici = `T:${b.quoi}${b.poids < 1 ? '2' : ''}`;
  if (quoi === 'barre') {
    if (p.rond || p.L < 1.3) return null;
    const voulu = { taille: p.L * R.BARRE_TABLE, descente, angle };
    const f = luminaire(l, 'barre', voulu);
    if (!f || f.d > p.L - 0.3 || !tient(surTable(l), p.c, 'suspension', 0.2, true) || aMoitieSurLeRepas(l, p.c, 0.1, b)) return null;
    return { ...base, cle: `${ici}:barre`, points: [point('dcl', p.c, f, 'tache', 'barre', voulu)], nom: `barre lumineuse sur ${ou}` };
  }
  // Une seule au milieu d'une table de 2,20 m laisse ses bouts dans l'ombre.
  if (quoi === 1 && !p.rond && p.L > 2.05) return null;
  if (quoi > 1 && (p.rond || p.L < (quoi === 2 ? 1.35 : 1.85))) return null;
  // Trop large pour la place : la même, plus petite. Une petite lampe vaut mieux qu'une table dans l'ombre.
  if (quoi === 1 && reduite < 1 && p.W * reduite * (R.DIAMETRE_TABLE + 0.06) < 0.15) return null;
  const voulu = { taille: p.W * (quoi === 1 ? reduite * (R.DIAMETRE_TABLE + 0.06) : quoi === 2 ? 0.36 : 0.26), descente };
  const role = quoi === 1 && reduite > 0.5 ? 'table' : 'petite';
  const f = luminaire(l, role, voulu);
  const plusPetite = () => (quoi === 1 && reduite > 0.5 ? surLePlateau(l, b, 1, reduite > 0.8 ? 0.7 : 0.45) : null);
  if (!f || f.d > p.W * 0.75) return plusPetite();
  const pas = quoi === 1 ? 0 : borne((p.L - 2 * R.BOUT_DE_TABLE - f.d * 0.5) / (quoi - 1), R.ENTRE_SUSPENSIONS.min, R.ENTRE_SUSPENSIONS.max);
  if (quoi > 1 && (pas < f.d + 0.12 || ((quoi - 1) * pas + f.d) / 2 > p.L / 2 - 0.08)) return null;
  rang += 1;
  const points = Array.from({ length: quoi }, (_, i): P => {
    const t = (i - (quoi - 1) / 2) * pas;
    return { ...point('dcl', { x: p.c.x + p.u.x * t, z: p.c.z + p.u.z * t }, f, 'tache', role, voulu), ...(quoi > 1 ? { rang } : {}) };
  });
  // La table n'arrête pas une porte, mais le mur, l'armoire et le détecteur comptent.
  if (!points.every((q) => tient(surTable(l), q.at, 'plafonnier', f.d) && !aMoitieSurLeRepas(l, q.at, f.d / 2, b))) return plusPetite();
  return { ...base, cle: `${ici}:${quoi}`, points, nom: quoi === 1 ? `suspension sur ${ou}` : `${enMots(quoi)} suspensions sur ${ou}` };
}

/** DES SPOTS LE LONG D'UN MEUBLE : au-dessus du bord où l'on se tient, sans se faire d'ombre. */
function bandeau(l: Lecture, rs: Rangee[], recul: (r: Rangee) => number, pas: number, mur: boolean): P[] | null {
  const lignes: Pt[][] = [];
  for (const [i, r] of rs.entries()) {
    let { de, a } = r;
    // Dans l'angle de deux meubles, la seconde ligne part après la première.
    for (const autre of rs.slice(0, i)) for (const [bout, sens] of [[de, 1], [a, -1]] as const) {
      const q = contreLeMur(autre.mur, surLeMur(r, bout + sens * 0.2, 0.3));
      if (q.d < 0.7 && q.t > autre.de - 0.2 && q.t < autre.a + 0.2) {
        if (sens > 0) de += 0.75;
        else a -= 0.75;
      }
    }
    // Une armoire voisine cache le bout.
    const cache = (t: number) => { const p = surLeMur(r, t, r.face + 0.2); return !pointInPolygon(p, l.contour) || l.hauts.some((m) => pointInPolygon(p, m.coins) || auBord(p, m.coins) < 0.1); };
    while (a - de > 0.6 && cache(de)) de += 0.05;
    while (a - de > 0.6 && cache(a)) a -= 0.05;
    if (a - de < 0.6) continue;
    const n0 = Math.max(1, Math.round((a - de) / pas + 0.15));
    let ligne = null as Pt[] | null;
    // Un point gêné par la VMC, un frigo : un de plus, un de moins, ou un peu plus serrés — jamais un écart boiteux.
    for (const n of [n0, n0 + 1, n0 - 1]) for (const k of [1, 0.9, 0.8]) for (const e of [0, 0.1, -0.08]) {
      if (ligne || n < 1 || (n > 1 && ((a - de) / n) * k < 0.6)) continue;
      const c = (de + a) / 2;
      const essai = repartis(de, a, n).map((t) => surLeMur(r, c + (t - c) * k, recul(r) + e));
      if (essai.every((p) => tient(l, p, 'spot') && dansLesYeux(l, p) !== 'lit')) ligne = essai;
    }
    // Deux meubles en angle : leurs lignes ne se marchent pas dessus.
    if (ligne && lignes.flat().some((p) => ligne!.some((q) => dist(p, q) < 0.6))) ligne = null;
    if (ligne) lignes.push(ligne);
    else if (i === 0) return null;
  }
  return lignes.length ? spots(l, lignes, 'tache', mur ? 'spotMur' : 'spot') : null;
}

/** Une applique peut-elle tenir là, à cette hauteur ? */
function auMur(l: Lecture, mur: MurLu, t: number, hauteur: number, large: number): boolean {
  if (mur.bas || t < large / 2 + 0.05 || t > mur.L - large / 2 - 0.05) return false;
  const p = surLeMur({ mur }, t, 0.06);
  if (l.hauteurEn(p) < hauteur + 0.3 || !pointInPolygon(surLeMur({ mur }, t, 0.2), l.contour)) return false;
  for (const o of l.piece.ouvertures) {
    const [a, b] = [contreLeMur(mur, l.loc(o.a)), contreLeMur(mur, l.loc(o.b))];
    if (Math.abs(a.d) > 0.3 || Math.abs(b.d) > 0.3) continue;
    if (t > Math.min(a.t, b.t) - large / 2 - 0.12 && t < Math.max(a.t, b.t) + large / 2 + 0.12) return false;
  }
  if (dansUnBattant(l, p, large / 2 + 0.03)) return false;
  for (const m of l.meubles) {
    if (m.haut < hauteur - 0.2 || m.bas > hauteur + 0.2 || /miroir|cadre/.test(m.category)) continue;
    if (pointInPolygon(p, m.coins) || auBord(p, m.coins) < large / 2 + (m.haut > 1.5 && m.bas < 0.5 ? 0.12 : 0.03)) return false;
  }
  for (const f of l.piece.auMur ?? []) if (dist(l.loc(f.at), p) < 0.25 && Math.abs(f.hauteur - hauteur) < 0.3) return false;
  // Volume 2 : une applique faite pour l'eau (`humide`, la seule qu'on choisisse ici).
  // D'un bout à l'autre, et ce qui dépasse du mur : une réglette qui finit au-dessus de la baignoire y est.
  return !l.humides.length || [-0.5, 0, 0.5].every((k) => [0.06, 0.15].every((d) => { const v = volumeAt(surLeMur({ mur }, t + k * large, d), hauteur, l.humides); return v === null || v === 2; }));
}

/** Entre les meubles hauts et la hotte, une applique d'ambiance n'a rien à faire : la cuisine a ses spots. */
const surLaCuisine = (l: Lecture, p: Pt): boolean => {
  if (l.piece.usage !== 'cuisine' && l.piece.usage !== 'sejour') return false;
  const devant = (mur: MurLu, ts: number[]) => { const { t, d } = contreLeMur(mur, p); return Math.abs(d) < 0.2 && t > Math.min(...ts) - 0.2 && t < Math.max(...ts) + 0.2; };
  return l.besoins.some((b) => b.quoi === 'cuisiner' && !!b.rangee && devant(b.rangee.mur, [b.rangee.de, b.rangee.a]))
    // Un évier seul, un réfrigérateur au bout de la rangée : la même chose.
    || l.meubles.some((m) => !!m.dos && /^(sink|stove|cooktop|oven|refrigerator)$/.test(m.category) && devant(m.dos, m.coins.map((c) => contreLeMur(m.dos!, c).t)));
};

function applique(l: Lecture, role: RoleDeLuminaire, mur: MurLu, t: number, hauteur: number, couche: Couche, voulu: Voulu = {}): P | null {
  const f = luminaire(l, role, voulu);
  if (!f || !auMur(l, mur, t, hauteur, f.d) || surLaCuisine(l, surLeMur({ mur }, t, 0))) return null;
  return { ...point('mural', surLeMur({ mur }, t, 0), f, couche, role, voulu), mur: { hauteur, nx: mur.n.x, nz: mur.n.z } };
}

/** LES SOLUTIONS DE CHAQUE BESOIN, la préférée d'abord. */
export function lesTaches(l: Lecture): Map<Besoin, CoucheDeLumiere[]> {
  const out = new Map<Besoin, CoucheDeLumiere[]>();
  const pousse = (b: Besoin, ...cs: (CoucheDeLumiere | null)[]) => {
    const bons = cs.filter((c): c is CoucheDeLumiere => !!c);
    if (bons.length) out.set(b, [...(out.get(b) ?? []), ...bons]);
  };
  const plans = l.besoins.filter((b) => b.quoi === 'cuisiner');
  for (const b of l.besoins) {
    if (b.quoi === 'manger' || b.quoi === 'ilot') {
      const L = b.plateau!.L;
      const ordre: (1 | 2 | 3 | 'barre')[] = L < 1.5 ? [1, 2, 'barre'] : L < 2 ? [2, 1, 'barre', 3] : [3, 2, 'barre'];
      pousse(b, ...ordre.map((q) => surLePlateau(l, b, q)));
      if (!out.has(b)) pousse(b, spotsDuPlateau(l, b));
    }
    if (b.quoi === 'cuisiner' && b === plans[0]) {
      const points = bandeau(l, plans.map((x) => x.rangee!), (r) => borne(r.face, R.RECUL_PLAN, 0.7), R.ECART_PLAN, false);
      if (points) pousse(b, { cle: 'T:plan', genre: 'T', famille: 'plan', points, soin: 1, besoin: b, nom: 'spots de cuisine', phrase: 'spots à 60 cm du mur, au-dessus de vos mains' });
    }
    if (b.quoi === 'dormir') {
      // Deux lits s'éclairent ensemble, avec les mêmes lampes.
      const lits = l.besoins.filter((x) => x.quoi === 'dormir');
      if (lits[0] === b) pousse(b, chevets(l, lits, 'applique'), chevets(l, lits, 'suspension'));
    }
    if (b.quoi === 'miroir') pousse(b, miroir(l, b, 'cotes'), miroir(l, b, 'dessus'), miroir(l, b, 'spots'));
    if (b.quoi === 'douche') {
      const points = volumeAt(b.c, l.H, l.humides) === null && tient(l, b.c, 'spot') ? spots(l, [[b.c]], 'tache') : null;
      if (points) pousse(b, { cle: 'T:douche', genre: 'T', famille: 'miroir', points, soin: 1, besoin: b, nom: 'spot dans la douche', phrase: 'un spot au-dessus de la douche' });
    }
    if ((b.quoi === 'habiller' || b.quoi === 'livres') && b.rangee) {
      // Toutes les portes d'un dressing s'éclairent ensemble.
      const freres = l.besoins.filter((x) => x.quoi === b.quoi && x.rangee);
      if (freres[0] !== b) continue;
      const points = bandeau(l, freres.map((x) => x.rangee!), (r) => r.face + R.RECUL_FACE, 0.9, true);
      const quoi = b.quoi === 'livres' ? 'de bibliothèque' : 'des placards';
      if (points) pousse(b, { cle: `T:${b.quoi}:${Math.round(b.c.x)}${Math.round(b.c.z)}`, genre: 'T', famille: 'rangement', points: points.map((p) => ({ ...p, couche: 'ambiance' as const })), soin: 1, besoin: b, sert: new Set(freres), nom: `spots ${quoi}`, phrase: `des spots à ${cote(R.RECUL_FACE)} des façades : on voit ce qu’on cherche` });
    }
    if ((b.quoi === 'linge' || b.quoi === 'bricoler') && b.rangee) {
      const points = bandeau(l, [b.rangee], (r) => borne(r.face, 0.6, 0.75), 0.9, false);
      if (points) pousse(b, { cle: `T:${b.quoi}`, genre: 'T', famille: 'atelier', points, soin: 1, besoin: b, nom: b.quoi === 'linge' ? 'spots du coin linge' : 'spots de l’établi', phrase: `des spots au-dessus ${b.quoi === 'linge' ? 'des machines' : 'de l’établi'}` });
    }
    if (b.quoi === 'travailler') {
      pousse(b, b.rangee ? null : surLePlateau(l, b, 'barre'));
      const points = b.rangee ? bandeau(l, [b.rangee], (r) => borne(r.face, 0.55, 0.8), 0.9, false) : null;
      if (points) pousse(b, { cle: `T:bureau:${Math.round(b.c.x * 5)}${Math.round(b.c.z * 5)}`, genre: 'T', famille: 'bureau', points, soin: 1, besoin: b, nom: 'spots du bureau', phrase: 'des spots au-dessus du bureau, pas dans l’écran' });
    }
    if (b.quoi === 'lire') pousse(b, liseuse(l, b));
  }
  return out;
}

/** Un fauteuil et sa lumière : sur le mur le plus proche, un peu à côté de l'épaule. */
function liseuse(l: Lecture, b: Besoin): CoucheDeLumiere | null {
  const mur = l.murs.map((m) => ({ m, q: contreLeMur(m, b.c) })).filter(({ m, q }) => q.d > 0 && q.d < 1 && q.t > 0 && q.t < m.L).sort((x, y) => x.q.d - y.q.d)[0];
  if (!mur) return null;
  for (const e of [0.5, -0.5, 0.65, -0.65]) {
    const p = applique(l, 'chevet', mur.m, mur.q.t + e, R.CHEVET.hauteur, 'tache');
    if (p) return { cle: 'T:lire', genre: 'T', famille: 'lecture', points: [p], soin: 1, besoin: b, nom: 'lampe de lecture', phrase: 'une applique près du fauteuil' };
  }
  return null;
}

/**
 * LES CHEVETS : la même chose des deux côtés d'un grand lit ; un petit lit n'a
 * que la sienne, du côté de sa table de nuit. Deux lits serrés l'un contre
 * l'autre partagent celle qui est entre eux.
 */
function chevets(l: Lecture, lits: Besoin[], quoi: 'applique' | 'suspension'): CoucheDeLumiere | null {
  const de = lits.map((b) => {
    const mur = b.meuble!.dos!;
    const le = b.meuble!.coins.map((p) => contreLeMur(mur, p).t);
    const [a, z] = [Math.min(...le), Math.max(...le)];
    return { b, mur, m: (a + z) / 2, deux: z - a >= 1.2, bords: [a - R.CHEVET.ecart, z + R.CHEVET.ecart] };
  });
  const [{ b, mur, deux, bords }] = de;
  const base = { genre: 'T' as const, famille: 'chevets' as const, soin: 1, besoin: b };
  if (quoi === 'applique') {
    const poses: { mur: MurLu; t: number; p: P }[] = [];
    const servis: Besoin[] = [];
    const essai = (m: MurLu, t: number) => { const p = applique(l, 'chevet', m, t, R.CHEVET.hauteur, 'tache'); return p && { mur: m, t, p }; };
    for (const x of de) {
      const nuit = l.meubles.filter((m) => /^chevet/i.test(m.modele ?? '')).map((m) => contreLeMur(x.mur, { x: m.cx, z: m.cz })).filter((q) => q.d > 0 && q.d < 0.6);
      const voisin = de.find((y) => y !== x && y.mur === x.mur);
      const envie = (t: number) => (nuit.some((q) => Math.abs(q.t - t) < 0.45) ? 2 : 0) + (voisin && (t - x.m) * (voisin.m - x.m) > 0 ? 1 : 0);
      const cotes = x.deux ? x.bords : [...x.bords].sort((p, q) => envie(q) - envie(p));
      const libres = cotes.map((t) => {
        const pres = poses.find((q) => q.mur === x.mur && Math.abs(q.t - t) < 0.35);
        // Trop près de celle de l'autre lit : une seule, entre les deux.
        return pres ? { pres, neuve: essai(x.mur, (pres.t + t) / 2) } : { pres: null, neuve: essai(x.mur, t) };
      });
      const pris = x.deux ? (libres.every((q) => q.neuve) ? libres : []) : libres.filter((q) => q.neuve).slice(0, 1);
      if (!pris.length) continue;
      servis.push(x.b);
      for (const { pres, neuve } of pris) {
        if (pres) poses.splice(poses.indexOf(pres), 1);
        poses.push(neuve!);
      }
    }
    if (servis[0] !== b) return null;
    const n = poses.length;
    return { ...base, sert: new Set(servis), cle: `T:chevet:mur${n}`, points: poses.map((q) => q.p), nom: n > 1 ? 'lampes de chevet' : 'lampe de chevet', phrase: `${n === 1 ? 'une applique' : `${enMots(n)} appliques`} à ${cote(R.CHEVET.hauteur)} du sol pour lire` };
  }
  if (lits.length > 1) return null;
  if (!deux || l.enPente) return null;
  const voulu = { taille: 0.18, descente: l.H - R.CHEVET.bas };
  const f = luminaire(l, 'petite', voulu);
  if (!f || f.d > 0.3 || bords[0] < 0.15 || bords[1] > mur.L - 0.15) return null;
  const points = bords.map((t) => point('dcl', surLeMur({ mur }, t, 0.25), f, 'tache', 'petite', voulu));
  // Au-dessus d'une table de nuit, pas dans une armoire ni sous une porte.
  const libre = points.every((p) =>
    pointInPolygon(p.at, l.contour) && auBord(p.at, l.contour) > f.d / 2 + 0.04 && !dansUnBattant(l, p.at, 0.2) && !l.obstacles.some((o) => dist(o.at, p.at) < R.LIBRE[o.kind]) &&
    !l.meubles.some((m) => m !== b.meuble && m.haut > R.CHEVET.bas - 0.1 && (pointInPolygon(p.at, m.coins) || auBord(p.at, m.coins) < 0.12)) &&
    !l.piece.ouvertures.some((o) => o.type !== 'window' && auBord(p.at, [l.loc(o.a), l.loc(o.b)]) < 0.5));
  return libre ? { ...base, cle: 'T:chevet:suspendu', points, nom: 'suspensions de chevet', phrase: `deux petites suspensions, à ${cote(R.CHEVET.bas)} du sol` } : null;
}

/** LE MIROIR : de chaque côté si la place y est, au-dessus, ou des spots devant. */
function miroir(l: Lecture, b: Besoin, quoi: 'cotes' | 'dessus' | 'spots'): CoucheDeLumiere | null {
  const v = b.meuble!;
  const mur = v.dos!;
  const { t } = contreLeMur(mur, b.c);
  const large = Math.max(...v.coins.map((p) => contreLeMur(mur, p).t)) - t;
  const base = { genre: 'T' as const, famille: 'miroir' as const, soin: 1, besoin: b };
  if (quoi === 'cotes') {
    const d = Math.max(R.MIROIR.ecart / 2, large + 0.05);
    const ps = [t - d, t + d].map((x) => applique(l, 'miroir', mur, x, R.MIROIR.hauteur, 'tache'));
    return ps[0] && ps[1] ? { ...base, cle: 'T:miroir:cotes', points: [ps[0], ps[1]], nom: 'deux lampes de miroir', phrase: `deux appliques à ${cote(R.MIROIR.hauteur)}, sans ombre sur le visage` } : null;
  }
  if (quoi === 'dessus') {
    const p = applique(l, 'reglette', mur, t, Math.min(R.MIROIR.dessus, l.H - 0.31), 'tache', { taille: large * 1.6 });
    return p && { ...base, cle: 'T:miroir:dessus', points: [p], nom: 'lampe de miroir', phrase: 'une réglette au-dessus du miroir' };
  }
  const d = large > 0.5 ? 0.45 : 0.3;
  // Devant un petit lavabo, dans un coin : un seul.
  const ligne = [[t - d, t + d], ...(large < 0.42 ? [[t]] : [])].map((ts) => ts.map((x) => surLeMur({ mur }, x, 0.5))).find((ps) => ps.every((p) => tient(l, p, 'spot')));
  if (!ligne) return null;
  const points = spots(l, [ligne], 'tache');
  return points && { ...base, cle: 'T:miroir:spots', points, nom: ligne.length > 1 ? 'spots du lavabo' : 'spot du lavabo', phrase: ligne.length > 1 ? 'deux spots devant la vasque' : 'un spot devant le lavabo' };
}

// ------------------------------------------------------------ A : l'ambiance

export function lesAmbiances(l: Lecture): CoucheDeLumiere[] {
  const u = l.piece.usage;
  const out: (CoucheDeLumiere | null)[] = [];
  if (u === 'exterieur') return dehors(l);
  if (['sejour', 'chambre', 'bureau'].includes(u)) out.push(corniche(l), lavage(l));
  if (u === 'circulation') out.push(lavage(l));
  if (u !== 'cuisine' || l.enPente) out.push(appliques(l));
  return out.filter((c): c is CoucheDeLumiere => !!c);
}

/** LA CORNICHE EN RUBAN, tout autour. Un placard qui monte au plafond la couperait : on s'en passe. */
function corniche(l: Lecture): CoucheDeLumiere | null {
  if (l.H < R.CORNICHE.plafondMin || l.enPente || l.aire < 8 || l.hauts.some((m) => m.haut > l.H - 0.2)) return null;
  const f = luminaire(l, 'corniche');
  const trace = rubanPeripherique(l.contour, R.CORNICHE.retrait);
  if (!f || !trace || trace.length > 10) return null;
  return { cle: 'A:corniche', genre: 'A', famille: 'corniche', soin: 1, points: [{ ...point('led', trace[0], f, 'ambiance', 'corniche'), trace, ferme: true, retrait: R.CORNICHE.retrait }], nom: 'ruban lumineux tout autour', phrase: 'un ruban caché fait le tour du plafond' };
}

/** UN MUR ÉCLAIRÉ de haut en bas : plein, sans fenêtre, ni télévision, ni armoire. */
function lavage(l: Lecture): CoucheDeLumiere | null {
  const recul = Math.min(R.reculDuMur(l.H), l.piece.usage === 'circulation' ? 0.6 : 9);
  const candidats = l.murs.filter((m) => m.L >= 2.2 && m.L <= 7).flatMap((mur) => {
    const perce = l.piece.ouvertures.some((o) => { const q = contreLeMur(mur, l.loc({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 })); return Math.abs(q.d) < 0.3 && q.t > 0 && q.t < mur.L; });
    const contre = l.meubles.filter((m) => m.dos === mur);
    if (perce || contre.some((m) => m.category === 'television' || /tv/i.test(m.modele ?? '') || (m.haut > 1.3 && m.category !== 'fireplace' && !/cadre|miroir|etagere/i.test(`${m.category} ${m.modele ?? ''}`)))) return [];
    const quoi = contre.some((m) => m.category === 'cadre') ? 'des tableaux' : contre.some((m) => m.category === 'fireplace') ? 'de la cheminée' : contre.some((m) => m.category === 'sofa') ? 'du canapé' : contre.some((m) => m.category === 'bed') ? 'du lit' : '';
    return [{ mur, quoi, score: mur.L + (({ 'des tableaux': 6, 'de la cheminée': 5, 'du canapé': 4, 'du lit': 2 } as Record<string, number>)[quoi] ?? 0) }];
  }).sort((a, b) => b.score - a.score);
  for (const { mur, quoi } of candidats) {
    const n = Math.max(2, Math.ceil(mur.L / (recul * R.ECART_LAVAGE) - 0.06));
    const ligne = repartis(0, mur.L, n).map((t) => surLeMur({ mur }, t, recul));
    if (!ligne.every((p) => tient(l, p, 'spot') && dansLesYeux(l, p) !== 'lit')) continue;
    const points = spots(l, [ligne], 'ambiance', 'spotMur');
    return points && { cle: 'A:mur', genre: 'A', famille: 'lavage', points, soin: 1, nom: `spots vers le mur${quoi ? ` ${quoi}` : ''}`, phrase: `des spots à ${cote(recul)} du mur l’éclairent de haut en bas` };
  }
  return null;
}

/** Au-dessus des yeux ; sous un plafond bas ou une pente, juste ce qu'il faut plus bas. */
const hautDApplique = (l: Lecture): number => Math.max(1.6, Math.min(R.COULOIR.hauteur, l.H - 0.36));

/** Des appliques sur un mur, entre deux bornes, là où il est assez haut : à écarts égaux, ou moins nombreuses. */
function surCeMur(l: Lecture, mur: MurLu, de: number, a: number, h = hautDApplique(l)): P[] {
  const bas = (t: number) => l.hauteurEn(surLeMur({ mur }, t, 0.06)) < h + 0.35;
  while (de < a && bas(de)) de += 0.1;
  while (a > de && bas(a)) a -= 0.1;
  if (a - de < 0.3) return [];
  for (let n = Math.max(1, Math.round((a - de) / R.COULOIR.ecart)); n >= 1; n--) {
    for (const k of n > 1 ? [1, 0.85, 1.12] : [1]) for (const e of [0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5, ...(n === 1 ? [0.8, -0.8, 1.1, -1.1, 1.4, -1.4] : [])]) {
      const c = (de + a) / 2;
      const ps = repartis(de, a, n).map((t) => applique(l, 'applique', mur, c + (t - c) * k + e, h, 'general'));
      if (ps.every((p): p is P => !!p)) return ps;
    }
  }
  return [];
}

/** DES APPLIQUES DANS CHAQUE PARTIE de la pièce : aucune branche d'un couloir ne reste dans le noir. */
function appliques(l: Lecture): CoucheDeLumiere | null {
  const points: P[] = [];
  const parties = l.enPente || l.biais ? [null] : l.zones.filter((z, i) => i === 0 || aireDe(z) >= 1.2);
  for (const z of parties) {
    const choix = l.murs.filter((m) => m.L >= 0.5 && !m.bas).flatMap((mur) => {
      // Sous une pente, un cran plus bas si c'est la seule façon.
      if (!z) { const ps = surCeMur(l, mur, 0, mur.L); return [ps.length || !l.enPente ? ps : surCeMur(l, mur, 0, mur.L, 1.6)]; }
      // La part de ce mur qui borde cette partie-là.
      const q = [{ x: z.x0, z: z.z0 }, { x: z.x1, z: z.z0 }, { x: z.x1, z: z.z1 }, { x: z.x0, z: z.z1 }].map((p) => contreLeMur(mur, p));
      if (Math.min(...q.map((k) => k.d)) > 0.7) return [];
      const [de, a] = [Math.max(0, Math.min(...q.map((k) => k.t))), Math.min(mur.L, Math.max(...q.map((k) => k.t)))];
      return a - de > 0.6 && Math.abs(Math.min(...q.map((k) => k.d))) < 0.7 ? [surCeMur(l, mur, de, a)] : [];
    }).filter((ps) => ps.length).sort((a, b) => b.length - a.length);
    if (!choix.length) return null;
    points.push(...choix[0]);
    // Une grande pièce, une pente : le mur d'en face aussi.
    const face = (l.enPente || Math.min(larg(z ?? l.Z), prof(z ?? l.Z)) > 2.4) && choix.find((ps) => ps[0].mur!.nx * choix[0][0].mur!.nx + ps[0].mur!.nz * choix[0][0].mur!.nz < -0.5);
    if (face) points.push(...face);
    // Dans une pièce où l'on vit, une applique seule de son côté a l'air oubliée.
    if ((l.piece.usage === 'sejour' || l.piece.usage === 'chambre') && choix[0].length === 1 && !face) return null;
  }
  const uniques = points.filter((p, i) => !points.some((q, j) => j < i && dist(p.at, q.at) < 0.6));
  if (uniques.length === 0 || uniques.length > 8) return null;
  const n = uniques.length;
  return { cle: `A:appliques:${n}`, genre: 'A', famille: 'appliques', points: uniques, soin: 0.95, nom: n > 1 ? `${enMots(n)} appliques au mur` : 'une applique au mur', phrase: `${n > 1 ? 'des appliques' : 'une applique'} à ${cote(hautDApplique(l))} du sol` };
}

/** DEHORS, sur le mur de la maison : près de la porte, de chaque côté, ou en rythme. */
function dehors(l: Lecture): CoucheDeLumiere[] {
  const out: CoucheDeLumiere[] = [];
  const passages = l.piece.ouvertures.map((o) => [l.loc(o.a), l.loc(o.b)] as const);
  const murs = l.murs.filter((m) => m.L >= 0.5 && !m.bas).sort((a, b) => {
    const perce = (m: MurLu) => passages.filter(([p, q]) => Math.abs(contreLeMur(m, { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }).d) < 0.35).length;
    return perce(b) - perce(a) || b.L - a.L;
  });
  if (!murs.length) return out;
  const h = `à ${cote(hautDApplique(l))} du sol`;
  const ajoute = (cle: string, points: P[], nom: string, phrase: string) => {
    if (points.length && !out.some((c) => c.points.length === points.length && c.points.every((p, i) => dist(p.at, points[i].at) < 0.3))) out.push({ cle, genre: 'A', famille: 'appliques', points, soin: 1, nom, phrase });
  };
  const pose = (mur: MurLu, ts: number[]): P[] => {
    const ps = ts.map((t) => applique(l, 'applique', mur, t, hautDApplique(l), 'general'));
    return ps.every((p): p is P => !!p) ? ps : [];
  };
  // Chaque porte de la maison, sur chaque mur : encadrée, ou éclairée du côté libre.
  for (const [k, mur] of murs.slice(0, 3).entries()) {
    const trou = passages.map(([p, q]) => [contreLeMur(mur, p), contreLeMur(mur, q)]).filter(([p, q]) => Math.abs(p.d) < 0.35 && Math.abs(q.d) < 0.35).map(([p, q]) => [Math.min(p.t, q.t), Math.max(p.t, q.t)]).sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
    if (!trou) continue;
    const e = 0.35;
    ajoute(`A:encadre${k}`, pose(mur, [trou[0] - e, trou[1] + e]), 'deux appliques près de la porte', `une applique de chaque côté, ${h}`);
    const seule = [trou[1] + e, trou[0] - e].map((t) => pose(mur, [t])).find((ps) => ps.length);
    if (seule) ajoute(`A:porte${k}`, seule, 'une applique près de la porte', `du côté libre, ${h}`);
  }
  // En rythme, le long de chaque mur où il y a la place ; puis sur deux murs.
  const rythmes = murs.map((m) => surCeMur(l, m, 0, m.L)).filter((ps) => ps.length);
  rythmes.slice(0, 2).forEach((ps, k) => ajoute(`A:facade${k}:${ps.length}`, ps, ps.length > 1 ? `${enMots(ps.length)} appliques en façade` : 'une applique en façade', `sur le mur de la maison, ${h}`));
  const [un, deux] = rythmes;
  if (un && deux && l.aire > 3) {
    const autre = deux.filter((p) => un.every((q) => dist(p.at, q.at) > 1.2)).slice(0, 2);
    if (autre.length) ajoute('A:deuxMurs', [...un, ...autre], 'appliques sur deux murs', `des appliques sur deux murs, ${h}`);
  }
  return out;
}
