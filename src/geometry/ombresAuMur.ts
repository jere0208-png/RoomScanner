/**
 * L'OMBRE D'UN MEUBLE SUR SON MUR.
 *
 * Chaque meuble posait son ombre au sol, jamais au mur : sous un meuble haut de
 * cuisine, le mur restait aussi clair qu'en plein milieu (1 % d'écart mesuré sur
 * l'iPhone simulé). Meubles hauts, hotte, télévision, vasque suspendue
 * semblaient collés sur l'image. En vrai la lumière vient d'en haut : le mur
 * est sombre juste dessous, un peu sur les côtés, à peine au-dessus.
 *
 * LE MÊME VOILE QU'AU SOL (code 9) : pas une lampe, pas une image de plus, et
 * le même appel de dessin. On choisit seulement où on lit son dégradé. Ce qui
 * est caché par les meubles ne se dessine pas ; deux meubles voisins n'ont
 * qu'une ombre, la plus forte des deux, sans feston à leur joint.
 *
 * Pour la carte graphique seulement, comme les plinthes et la crédence.
 */
import type { Face3D } from './scene3d';
import type { GroupeLocal, PoseDeMeuble } from './modeles3d';
import { avance, largeurDeLaBaie, lecteurDesNus, long, sans, type Batis, type Intervalle, type Nu } from './plinthes';
import { REVETEMENT_EP } from './revetements';

/** Ce qui a un dos plein. Une table, une chaise, une plante laissent passer le jour. */
const PLEIN = /storage|cabinet|refrigerator|fridge|stove|oven|washer|dryer|dishwasher|television|^tv$|bathtub|radiateur|chauffeeau|climatiseur|chaudiere|fireplace|piano|cadre|toilet|\bbed\b|sofa/i;
const CUVE = /^(sur-mesure:)?(evier|vasque|meublevasque|doublevasque)/i;
/** Du verre, des barreaux, une échelle : le mur se voit au travers. */
const A_JOUR = /^(sur-mesure:)?(douche|litbebe|litmezzanine|wcsuspendu)/i;
const faitDeLOmbre = (m: PoseDeMeuble): boolean => {
  const modele = m.modele ?? '';
  if (m.height < 0.2 || m.width <= 0.1 || m.depth <= 0.015 || A_JOUR.test(modele)) return false;
  return PLEIN.test(m.category) || (/sink/i.test(m.category) && CUVE.test(modele));
};
/** Plus loin du mur, le meuble ne lui fait plus d'ombre nette (m). */
const CONTRE = 0.08;
/** Les bords d'un appareil sont arrondis : l'ombre commence un peu derrière, sans liseré clair (m). */
const BORD = 0.025;
/** Un vide plus étroit entre deux meubles est à l'ombre comme eux (m). */
const ETROIT = 0.3;
/** Devant le mur : ce qu'il faut pour ne pas se disputer le pixel (m). */
const DEVANT = 0.003;
/** La force au contact, de 0 à 1 dans le dégradé du voile : dessous, sur les côtés d'un meuble posé au sol, au-dessus. */
const DESSOUS = 0.68;
const PIED = 0.5;
const DESSUS = 0.3;

interface Rect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** La portée de l'ombre : sur les côtés, dessous, au-dessus (m). */
  cote: number;
  bas: number;
  haut: number;
  /** Sa force au dessous et au dessus. */
  fBas: number;
  fHaut: number;
}

/** Un morceau de mur, et l'ombre à ses quatre coins : en bas à gauche, à droite, en haut à droite, à gauche. */
interface Case {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  f: number[];
}
const proche = (a: number, b: number) => Math.abs(a - b) < 0.012;

const borne = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Ce que ce meuble couvre de cette face de mur ; `null` : il n'est pas contre elle. */
function couvre(p: PoseDeMeuble, A: { x: number; z: number }, u: { x: number; z: number }, n: { x: number; z: number }, L: number): Rect | null {
  const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
  const [cu, cn] = [c * u.x + s * u.z, c * n.x + s * n.z];
  // D'équerre avec le mur, à trois degrés près.
  if (Math.min(Math.abs(cu), Math.abs(cn)) > 0.05) return null;
  const [dx, dz] = [p.cx - A.x, p.cz - A.z];
  const [x, d] = [dx * u.x + dz * u.z, dx * n.x + dz * n.z];
  const long = Math.abs(cu) > 0.5;
  const [demi, saillie] = long ? [p.width / 2, p.depth / 2] : [p.depth / 2, p.width / 2];
  const jeu = d - saillie;
  if (d <= 0 || jeu > CONTRE || jeu < -0.1 || demi < 0.05 || x + demi < 0 || x - demi > L) return null;
  const fond = 2 * saillie;
  const pose = p.yb < 0.05;
  // Un cadre, une affiche : deux centimètres de saillie, une ombre légère.
  const force = (1 - 0.7 * Math.max(0, jeu) / CONTRE) * borne(fond / 0.12, 0.4, 1);
  // Un lit, un canapé : seul leur dos monte ; par le côté, c'est le matelas, l'accoudoir. Une baignoire : sa cuve, pas son pare-douche.
  const dos = -s * n.x + c * n.z < -0.9;
  const plafond = /bathtub/i.test(p.category) ? 0.6 : !dos && /\bbed\b|sofa/i.test(p.category) ? 0.55 : Infinity;
  // Une hotte : sa lame porte l'ombre, pas le vide à côté de sa cheminée (voir `hotte` et `hotteInclinee`).
  const quoi = (p.modele ?? '').replace('sur-mesure:', '');
  const h = quoi === 'hotte' ? Math.min(0.06, p.height * 0.3) : quoi === 'hotteInclinee' ? Math.min(0.42, p.height * 0.5) : Math.min(p.height, plafond);
  return {
    x0: x - demi,
    x1: x + demi,
    y0: pose ? 0 : p.yb,
    y1: p.yb + h - Math.min(BORD, h / 4),
    cote: borne(0.04 + fond * 0.36, 0.05, 0.18),
    bas: pose ? 0 : borne(0.06 + fond * 0.7, 0.08, 0.34),
    haut: borne(0.03 + fond * 0.1, 0.03, 0.08),
    fBas: (pose ? PIED : DESSOUS) * force,
    fHaut: DESSUS * force,
  };
}

/** L'ombre d'un meuble en un point du mur, de 0 à 1. */
function enUnPoint(r: Rect, x: number, y: number): number {
  const dx = Math.max(r.x0 - x, x - r.x1, 0);
  const dy = Math.max(r.y0 - y, y - r.y1, 0);
  const portee = y < r.y0 ? r.bas : r.haut;
  if (dx >= r.cote || (dy > 0 && dy >= portee)) return 0;
  const f = r.fBas + (r.fHaut - r.fBas) * borne((y - r.y0) / (r.y1 - r.y0), 0, 1);
  return f * (1 - dx / r.cote) * (dy > 0 ? 1 - dy / portee : 1);
}

/** Un bord libre recule d'un rien ; un bord contre un voisin reste au joint. */
const enRetrait = (rects: Rect[]): Rect[] =>
  rects.map((r) => {
    const contre = (x: number) => rects.some((q) => q !== r && q.x0 < x + 0.04 && q.x1 > x - 0.04 && Math.min(q.y1, r.y1) - Math.max(q.y0, r.y0) > 0.1);
    return { ...r, x0: r.x0 + (contre(r.x0) ? 0 : BORD), x1: r.x1 - (contre(r.x1) ? 0 : BORD) };
  });

/** Ceux qui se suivent, au même dessous : une seule ombre, la plus forte. L'intervalle étroit, plus profond que large, reste dans l'ombre : sans
    quoi chaque joint marquait d'une raie claire. */
function enRangs(rects: Rect[]): Rect[][] {
  const rangs: Rect[][] = [];
  for (const r of [...rects].sort((a, b) => a.x0 - b.x0)) {
    const g = rangs.find((rs) => rs.some((q) => Math.abs(q.y0 - r.y0) < 0.04 && r.x0 - q.x1 < ETROIT));
    const avant = g ? Math.max(...g.map((q) => q.x1)) : 0;
    if (g && r.x0 > avant) g.push({ ...r, x0: avant, x1: r.x0, y1: Math.min(r.y1, ...g.map((q) => q.y1)) });
    if (g) g.push(r);
    else rangs.push([r]);
  }
  return rangs;
}

const ranger = (v: number[], a: number, b: number) =>
  v.filter((x) => x > a && x < b).concat(a, b).sort((x, y) => x - y).filter((x, k, t) => k === 0 || x - t[k - 1] > 1e-4);

/** Les ombres de tous les meubles sur tous les murs, en un seul groupe ; `null` s'il n'y en a pas. */
export function ombresAuMur(o: Batis & { meubles: readonly PoseDeMeuble[]; revetements: readonly Face3D[] }): GroupeLocal | null {
  const pleins = o.meubles.filter(faitDeLOmbre);
  if (pleins.length === 0) return null;
  const lire = lecteurDesNus(o);
  const v: number[] = [];
  const i: number[] = [];
  const faits: Nu[] = [];
  for (const w of o.walls) {
    const q = o.quads.get(w.id);
    if (w.type !== 'wall' || !q) continue;
    for (const [A, B] of [[q.a1, q.b1], [q.b2, q.a2]] as const) {
      const L = long(A, B);
      if (L < 0.05) continue;
      const u = { x: (B.x - A.x) / L, z: (B.z - A.z) / L };
      const n = { x: -u.z, z: u.x };
      const rects = enRetrait(pleins.flatMap((m) => couvre(m, A, u, n, L) ?? []));
      if (rects.length === 0) continue;
      const nu = lire(w.id, A, B);
      if (!nu) continue;
      // Deux murs confondus, relevés chacun par sa pièce : une seule ombre (voir `plinthes`).
      let libre = nu.libre;
      for (const f of faits) {
        if (f.n.x * n.x + f.n.z * n.z < 0.999 || Math.abs((f.p.x - A.x) * n.x + (f.p.z - A.z) * n.z) > 0.03) continue;
        const le = (c: { x: number; z: number }) => ((c.x - A.x) * u.x + (c.z - A.z) * u.z) / L;
        libre = sans(libre, [le(f.p), le(f.q)].sort((a, b) => a - b) as Intervalle);
      }
      faits.push(nu);
      const baies = (o.holes.get(w.id) ?? []).map((h) => ({ x: largeurDeLaBaie(o, w, A, B, h, 0).map((t) => t * L), y0: h.y0, y1: h.y1 }));
      // Sur la crédence quand il y en a une : elle dépasse du mur de huit millimètres.
      const devant = DEVANT + (o.revetements.some((f) => f.wallId === w.id) ? REVETEMENT_EP : 0);
      const P = avance(A, n, devant);
      const xs = ranger([...rects.flatMap((r) => [r.x0 - r.cote, r.x0, r.x1, r.x1 + r.cote]), ...libre.flat().map((t) => t * L), ...baies.flatMap((b) => b.x)], 0, L);
      const ys = ranger([...rects.flatMap((r) => [r.y0 - r.bas, r.y0, r.y1, r.y1 + r.haut]), ...baies.flatMap((b) => [b.y0, b.y1])], 0, w.height);
      const rangs = enRangs(rects);
      // Deux ombres distinctes se composent : entre deux meubles proches, le mur ne s'éclaire pas d'une raie.
      const ombre = (x: number, y: number) => 1 - rangs.reduce((jour, rs) => jour * (1 - rs.reduce((f, q) => Math.max(f, enUnPoint(q, x, y)), 0)), 1);
      const grille = ys.map((y) => xs.map((x) => ombre(x, y)));
      const cases: Case[] = [];
      let dessous: Case[] = [];
      for (let k = 1; k < ys.length; k++) {
        const [y0, y1] = [ys[k - 1], ys[k]];
        const ym = (y0 + y1) / 2;
        const rang: Case[] = [];
        for (let j = 1; j < xs.length; j++) {
          const [x0, x1] = [xs[j - 1], xs[j]];
          const xm = (x0 + x1) / 2;
          const f = [grille[k - 1][j - 1], grille[k - 1][j], grille[k][j], grille[k][j - 1]];
          if (
            Math.max(...f) < 0.03 ||
            !libre.some(([a, b]) => xm > a * L && xm < b * L) ||
            rects.some((r) => xm > r.x0 && xm < r.x1 && ym > r.y0 && ym < r.y1) ||
            baies.some((b) => xm > b.x[0] && xm < b.x[1] && ym > b.y0 && ym < b.y1)
          )
            continue;
          // Dans le prolongement de la précédente : une seule case, le dégradé est le même.
          const s = rang[rang.length - 1];
          if (s && s.x1 === x0) {
            const k0 = (x1 - s.x0) / (s.x1 - s.x0);
            if (proche(s.f[0] + (s.f[1] - s.f[0]) * k0, f[1]) && proche(s.f[3] + (s.f[2] - s.f[3]) * k0, f[2])) {
              rang[rang.length - 1] = { ...s, x1, f: [s.f[0], f[1], f[2], s.f[3]] };
              continue;
            }
          }
          rang.push({ x0, x1, y0, y1, f });
        }
        // De même, de bas en haut.
        dessous = rang.map((c) => {
          const b = dessous.find((d) => d.x0 === c.x0 && d.x1 === c.x1 && d.y1 === c.y0);
          const k0 = b ? (c.y1 - b.y0) / (b.y1 - b.y0) : 0;
          if (b && proche(b.f[0] + (b.f[3] - b.f[0]) * k0, c.f[3]) && proche(b.f[1] + (b.f[2] - b.f[1]) * k0, c.f[2])) {
            b.y1 = c.y1;
            b.f = [b.f[0], b.f[1], c.f[2], c.f[3]];
            return b;
          }
          cases.push(c);
          return c;
        });
      }
      for (const { x0, x1, y0, y1, f } of cases) {
        const base = v.length / 8;
        // Le dégradé du voile s'éteint au bord (`u` = 1) et vaut sa pleine force à un quart du bord.
        [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y], j) => v.push(P.x + u.x * x, y, P.z + u.z * x, n.x, 0, n.z, 1 - f[j] / 8, 0.5));
        // La diagonale qui suit l'ombre : sans elle, un angle s'éteignait d'un coup.
        if (f[0] + f[2] >= f[1] + f[3]) i.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      }
    }
  }
  return i.length > 0 ? { mat: 'ombre', couleur: '#000000', v, i } : null;
}
