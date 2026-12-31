/**
 * PILE EN FACE, OU FRANCHEMENT À CÔTÉ — l'œil voit dix centimètres d'écart entre deux lampes qui se suivent.
 *
 * Les couches naissent chacune de sa raison : les spots, des murs ; la suspension, de la table. Réunies, un rang tombe
 * parfois à dix centimètres de la table. On fait alors glisser UN rang ENTIER (ou la lampe centrale) : ses écarts restent
 * égaux, et son bord change de quelques centimètres, ce qui ne se voit pas. En dernier recours, une rangée seule. Les lampes d'une tâche ne bougent jamais.
 */
import type { CoucheDeLumiere } from './eclairageCouches';
import { tropPres, type Idee } from './eclairageNote';
import { tient, type Lecture, type P } from './eclairagePiece';
import { empriseDe } from './luminaires';

/** En deçà, c'est aligné ; au-delà, c'est voulu. */
const PILE = 0.03;
const VOULU = 0.17;
/** Plus loin, le rang se décentre trop : mieux vaut le laisser. */
const GLISSE = 0.13;

type Cle = 'x' | 'z';
const AXES: [Cle, Cle][] = [['x', 'z'], ['z', 'x']];
const auPlafond = (ps: P[]) => ps.filter((p) => !p.mur && !p.trace);

/** De combien `a` est de travers avec `b`, sur cet axe ; 0 s'ils sont alignés, loin, ou du même rang. */
function ecart(a: P, b: P, [u, w]: [Cle, Cle]): number {
  if (a.rang !== undefined && a.rang === b.rang) return 0;
  const e = b.at[u] - a.at[u];
  const o = Math.abs(b.at[w] - a.at[w]);
  return Math.abs(e) > PILE && Math.abs(e) < VOULU && o > 0.4 && o < 3.2 ? e : 0;
}

/** L'œil compare deux voisines : une autre lampe entre elles, il ne voit plus l'écart. */
const voisines = (ps: P[], a: P, b: P, [u, w]: [Cle, Cle]) =>
  !ps.some((m) => m !== a && m !== b && Math.abs(m.at[u] - (a.at[u] + b.at[u]) / 2) < 0.25 && (m.at[w] - a.at[w]) * (m.at[w] - b.at[w]) < 0);

/** Combien de paires de travers. */
export function deTravers(points: P[]): number {
  const ps = auPlafond(points);
  let n = 0;
  for (let i = 0; i < ps.length; i++) for (let k = i + 1; k < ps.length; k++) if (AXES.some((x) => ecart(ps[i], ps[k], x) && voisines(ps, ps[i], ps[k], x))) n += 1;
  return n;
}

const seLoge = (l: Lecture, p: P) => tient(l, p.at, p.kind === 'spot' ? 'spot' : p.luminaire.descente ? 'suspension' : 'plafonnier', p.kind === 'spot' ? 0.1 : empriseDe(p.luminaire).long);

/** Des spots semés un à un : ceux qui se suivent presque prennent la même ligne, au milieu. */
function memeLigne(ps: P[], [u]: [Cle, Cle]): Map<P, P> {
  const neufs = new Map<P, P>();
  const tri = [...ps].sort((a, b) => a.at[u] - b.at[u]);
  for (let i = 0; i < tri.length;) {
    let k = i + 1;
    while (k < tri.length && tri[k].at[u] - tri[i].at[u] < VOULU) k += 1;
    const v = tri.slice(i, k).reduce((t, p) => t + p.at[u], 0) / (k - i);
    for (const p of tri.slice(i, k)) neufs.set(p, { ...p, at: { ...p.at, [u]: v } });
    i = k;
  }
  return neufs;
}

/** La même idée, mieux alignée ; `null` si rien ne gagne à glisser. */
export function aligner(l: Lecture, i: Idee): Idee | null {
  let mieux = i;
  let n = deTravers(i.points);
  if (!n) return null;
  for (let tour = 0; tour < 3 && n; tour++) {
    let gagne: Idee | null = null;
    for (const c of mieux.couches) {
      // Ce qui est déjà posé (`X`) ne bouge jamais.
      if (c.genre !== 'S' && !(c.genre === 'V' && c.famille === 'centre')) continue;
      const tous = auPlafond(mieux.points.filter((p) => c.points.includes(p)));
      const rangs = [...new Set(tous.map((p) => p.rang))].map((r) => tous.filter((p) => p.rang === r));
      // Le bloc d'abord ; sinon une rangée seule. Celle qui casserait une colonne compterait plus de travers : refusée.
      for (const siens of rangs.length > 1 ? [tous, ...rangs] : [tous]) for (const axe of AXES) {
        if (!siens.length) continue;
        const autres = mieux.points.filter((p) => !siens.includes(p));
        const essayer = (neufs: Map<P, P>) => {
          const points = mieux.points.map((p) => neufs.get(p) ?? p);
          const k = deTravers(points);
          if (k >= n || [...neufs.values()].some((p) => !seLoge(l, p) || autres.some((q) => tropPres(p, q)))) return;
          n = k;
          const glissee: CoucheDeLumiere = { ...c, points: c.points.map((p) => neufs.get(p) ?? p) };
          gagne = { ...mieux, couches: mieux.couches.map((x) => (x === c ? glissee : x)), points };
        };
        if (siens.length > 1 && siens.every((p) => p.rang === undefined)) essayer(memeLigne(siens, axe));
        const pas = new Set<number>();
        for (const a of siens) for (const b of auPlafond(autres)) { const e = ecart(a, b, axe); if (e && Math.abs(e) <= GLISSE) pas.add(Math.round(e * 1000) / 1000); }
        for (const e of [...pas].sort((x, y) => Math.abs(x) - Math.abs(y))) {
          essayer(new Map(siens.map((p) => [p, { ...p, at: { ...p.at, [axe[0]]: p.at[axe[0]] + e } }])));
        }
      }
    }
    if (!gagne) break;
    mieux = gagne;
  }
  return mieux === i ? null : mieux;
}
