/**
 * OÙ SE BRANCHE CHAQUE APPAREIL — règle du patron, électricien (31/12/2026) :
 * « la prise du frigo doit être derrière celui-ci, c'est logique, personne ne
 * branche sa prise de frigo en crédence ». La leçon vaut pour tous : une prise
 * dédiée se pose là où l'on branche vraiment l'appareil, cordon caché, et là où
 * l'on peut encore la débrancher.
 *
 *   on le tire pour l'atteindre (réfrigérateur, congélateur) : DERRIÈRE lui, en bas ;
 *   il est encastré sous le plan (lave-vaisselle, four, machine) : dans le MEUBLE
 *     D'À CÔTÉ, en bas, dont on ouvre la porte ; le lave-vaisselle sous l'évier.
 *     Pas de meuble à côté : derrière lui, en bas ;
 *   four en colonne : pareil, jamais au dos du four, où la prise le pousserait ;
 *   machine posée au sol : AU-DESSUS d'elle, dans sa largeur ;
 *   hotte : dans sa cheminée, à 1,80 m au moins (NF C 15-100, relu chez deux
 *     vendeurs : Legrand et Castorama) ;
 *   chauffe-eau, sèche-serviettes, radiateur, climatiseur : sortie de câble sous
 *     l'appareil ou en bas de lui.
 *
 * Ce qui est USAGE et non norme : tout sauf la hotte. Deux sources concordent pour
 * l'encastré : la notice de raccordement d'Ikea (« dans l'armoire à côté de
 * l'électroménager », impossible derrière un four combiné) et les électriciens des
 * forums (« la décaler sous l'évier, pour qu'elle reste accessible »).
 */
import type { FixtureKind } from './electrical';
import { FIXTURES } from './electrical';
import type { Pt, WallSeg } from './floorplan';
import { centreDe, dessusDe, empriseAuMur, lireLeMur, type MeublePose, type MurLu } from './faitsDePiece';
import { estMicroOndes } from './furniture';

export type Appareil = MeublePose & { category?: string; modele?: string };
export interface PlaceDePrise {
  wall: WallSeg;
  along: number;
  side: 1 | -1;
  height: number;
  ou: 'derriere' | 'voisin' | 'dessus' | 'cote';
}
export interface Branchement {
  kind: FixtureKind;
  usage: string;
  /** Les places, de la meilleure à la moins bonne : la première permise se prend. */
  places: PlaceDePrise[];
}

const BAS = 0.25;
/** La norme n'admet au-dessus des feux qu'une prise, celle de la hotte, et pas plus bas. */
const HOTTE = 1.85;
/** Un plan de travail finit entre 80 cm et un mètre. */
const SOUS_PLAN = 1.02;

/** L'appareil, son sigle et ce qui l'alimente. `null` : il se branche où l'on veut. */
export function alimentationDe(o: Appareil, sol: number): { kind: FixtureKind; usage: string } | null {
  const [cat, modele] = [o.category ?? '', o.modele ?? ''];
  const bas = dessusDe(o, sol) - o.height;
  // Posé sur le plan, il prend une prise de la crédence ; suspendu, il a la sienne.
  if (estMicroOndes(o)) return bas > 1.2 ? { kind: 'prise', usage: 'MI' } : null;
  if (/congelateur/i.test(modele)) return { kind: 'prise20', usage: 'CG' };
  if (/refrigerator/i.test(cat)) return { kind: 'prise', usage: 'FRI' };
  if (/dishwasher/i.test(cat)) return { kind: 'prise20', usage: 'LV' };
  // « washerDryer », le seul mot de l'iPhone pour les deux, est un lave-linge.
  if (/washer/i.test(cat)) return { kind: 'prise20', usage: 'LL' };
  if (/dryer/i.test(cat)) return { kind: 'prise20', usage: 'SL' };
  if (/oven/i.test(cat)) return { kind: 'prise20', usage: 'FO' };
  if (/stove|cooktop/i.test(cat)) return { kind: 'prise32', usage: 'PL' };
  if (/^hotte/i.test(modele)) return { kind: 'prise', usage: 'H' };
  if (/chauffeEau/i.test(cat)) return { kind: 'sortieCable', usage: 'CU' };
  if (/^secheServiettes/i.test(modele)) return { kind: 'sortieCable', usage: 'SS' };
  // Ceux qu'on fixe : un radiateur ou un climatiseur mobile se branche sur une prise.
  if (/^radiateur(Vertical)?$/.test(modele)) return { kind: 'sortieCable', usage: 'CH' };
  if (/^clim$/.test(modele)) return { kind: 'sortieCable', usage: 'CL' };
  return null;
}

/** Un meuble bas où passer un cordon : un caisson, l'évier. Pas un autre appareil, qui remplit le sien. */
const ACCUEILLE = /storage|cabinet|sink|console|desserte/i;
const APPAREIL = /oven|dishwasher|washer|dryer|stove|cooktop|refrigerator/i;

/**
 * Les places où brancher `o`, contre les murs de sa pièce. Le mur de son dos
 * d'abord : dans un angle, l'appareil en touche deux et ne se tire que d'un. Une
 * façade contre un mur n'existe pas : la boîte a été relevée à l'envers, et ce
 * mur-là est encore celui de son dos.
 */
export function brancher(o: Appareil, murs: readonly WallSeg[], objets: readonly Appareil[], sol: number): Branchement | null {
  const quoi = alimentationDe(o, sol);
  if (!quoi) return null;
  const c = centreDe(o);
  const face = { x: o.transform[8] ?? 0, z: o.transform[10] ?? 1 };
  const proches = murs
    .filter((w) => w.type === 'wall')
    .map((w) => lireLeMur(w, c))
    .map((m) => ({ m, e: empriseAuMur(o, m) }))
    .filter(({ m, e }) => m.len >= 0.3 && e.jour <= 0.4 && e.t > -0.05 && e.t < m.len + 0.05)
    .map((x) => ({ ...x, note: Math.max(0, x.e.jour) + (Math.abs(x.m.n.x * face.x + x.m.n.z * face.z) > 0.7 ? 0 : 0.3) }))
    .sort((a, b) => a.note - b.note);
  const [dessus, bas] = [dessusDe(o, sol), dessusDe(o, sol) - o.height];
  const au = (m: MurLu, along: number, height: number, ou: PlaceDePrise['ou']): PlaceDePrise[] => {
    const demi = FIXTURES[quoi.kind].w / 2;
    return along < demi + 0.02 || along > m.len - demi - 0.02 ? [] : [{ wall: m.wall, along, side: m.side, height, ou }];
  };
  const autres = objets.filter((x) => x !== o);
  /** Dans sa largeur : son milieu, puis de part et d'autre, sans en sortir. */
  const dedans = (height: number, ou: PlaceDePrise['ou'] = 'derriere') =>
    proches.flatMap(({ m, e }) => {
      const marge = (e.t1 - e.t0) / 2 - FIXTURES[quoi.kind].w / 2;
      return [0, 0.1, -0.1, 0.2, -0.2, marge, -marge].filter((d) => Math.abs(d) <= marge + 1e-6).flatMap((d) => au(m, e.t + d, height, ou));
    });
  const aCote = (height: number) => proches.flatMap(({ m, e }) => [e.t1 + 0.12, e.t0 - 0.12, e.t1 + 0.25, e.t0 - 0.25].flatMap((t) => au(m, t, height, 'cote')));
  /** Le meuble bas qui le touche : l'évier d'abord pour ce qui prend l'eau, en dernier pour le four. */
  const chezLeVoisin = () =>
    proches.slice(0, 1).flatMap(({ m, e }) =>
      autres
        .map((x) => ({ x, f: empriseAuMur(x, m) }))
        .filter(({ x, f }) => ACCUEILLE.test(x.category ?? '') && !APPAREIL.test(x.category ?? '') && f.jour < 0.3 && dessusDe(x, sol) > 0.7 && dessusDe(x, sol) < SOUS_PLAN && dessusDe(x, sol) - x.height < 0.2 && f.t1 - f.t0 >= 0.28)
        .filter(({ f }) => Math.min(Math.abs(f.t0 - e.t1), Math.abs(f.t1 - e.t0)) < 0.12)
        .sort((a, b) => {
          const eau = (y: typeof a) => (/sink/i.test(y.x.category ?? '') === (quoi.usage !== 'FO') ? 0 : 1);
          // Un meuble d'angle s'atteint mal : l'autre voisin d'abord.
          const angle = (y: typeof a) => (empriseAuMur(y.x, m).prof > 0.75 ? 0.5 : 0);
          return eau(a) + angle(a) - eau(b) - angle(b);
        })
        .flatMap(({ f }) => {
          const [bord, sens, fin] = Math.abs(f.t0 - e.t1) < Math.abs(f.t1 - e.t0) ? [e.t1, 1, f.t1] : [e.t0, -1, f.t0];
          return [0.12, 0.24, 0.36, 0.48].filter((d) => (fin - bord) * sens - d > 0.06).flatMap((d) => au(m, bord + sens * d, BAS, 'voisin'));
        }),
    );
  /** Sous un plan : un meuble bas ou l'évier le touche. */
  const encastre = () => dessus <= SOUS_PLAN && chezLeVoisin().length > 0;
  const couvert = (p: PlaceDePrise) =>
    autres.some((x) => {
      const f = empriseAuMur(x, lireLeMur(p.wall, c));
      return f.jour < 0.3 && f.jour > -0.4 && p.along > f.t0 - 0.03 && p.along < f.t1 + 0.03 && dessusDe(x, sol) > p.height && dessusDe(x, sol) - x.height < p.height;
    });
  const places = (() => {
    switch (quoi.usage) {
      case 'FRI':
      case 'CG':
        return [...dedans(BAS), ...aCote(BAS)];
      case 'LV':
      case 'FO':
        return [...chezLeVoisin(), ...dedans(BAS)];
      case 'LL':
      case 'SL': {
        if (encastre()) return [...chezLeVoisin(), ...dedans(BAS)];
        const h = FIXTURES.prise20.std;
        // Une machine sur l'autre : la prise serait dans son dos, elle passe à côté.
        const libres = (dessus < h ? dedans(h, 'dessus') : []).filter((p) => !couvert(p));
        // Sous une fenêtre, rien à 1,10 m : en bas, derrière elle, et on la tire.
        return [...libres, ...aCote(h).filter((p) => !couvert(p)), ...dedans(h, 'dessus'), ...dedans(BAS), ...aCote(BAS)];
      }
      case 'PL':
        return dedans(FIXTURES.prise32.std);
      case 'H':
        return dedans(Math.max(HOTTE, (bas + dessus) / 2));
      case 'MI':
        return dedans((bas + dessus) / 2);
      case 'CU':
        // Pendu : juste dessous, dans sa largeur. Au sol : à côté, la trappe reste accessible.
        return bas > 0.35 ? dedans(Math.max(BAS, bas - 0.12)) : [...aCote(1.1), ...dedans(BAS)];
      default:
        return dedans(Math.max(BAS, bas + 0.05));
    }
  })();
  return { ...quoi, places };
}

/**
 * L'appareil d'eau QUI N'EST PAS ENCORE LÀ : sa prise attend sous l'évier, contre
 * un de ses côtés. Dans le meuble voisin, elle finirait au dos de la machine qui
 * prendra sa place. Le côté qui a un meuble d'abord : c'est là qu'elle viendra.
 */
export function sousLEvier(usage: string, murs: readonly WallSeg[], objets: readonly Appareil[], sol: number): Branchement | null {
  const evier = objets.find((o) => /sink/i.test(o.category ?? '') && o.width >= 0.5 && dessusDe(o, sol) < SOUS_PLAN && dessusDe(o, sol) - o.height < 0.2);
  if (!evier) return null;
  const c = centreDe(evier);
  const face = { x: evier.transform[8] ?? 0, z: evier.transform[10] ?? 1 };
  const m = murs
    .filter((w) => w.type === 'wall')
    .map((w) => lireLeMur(w, c))
    .filter((x) => empriseAuMur(evier, x).jour <= 0.4 && x.n.x * face.x + x.n.z * face.z > 0.7)
    .sort((a, b) => empriseAuMur(evier, a).jour - empriseAuMur(evier, b).jour)[0];
  if (!m) return null;
  const e = empriseAuMur(evier, m);
  const meuble = (t: number) =>
    objets.some((x) => {
      const f = empriseAuMur(x, m);
      return x !== evier && f.jour < 0.3 && /storage|cabinet/i.test(x.category ?? '') && dessusDe(x, sol) < SOUS_PLAN && t > f.t0 && t < f.t1;
    });
  const bords = [
    { t: e.t0 + 0.12, voisin: meuble(e.t0 - 0.15) },
    { t: e.t1 - 0.12, voisin: meuble(e.t1 + 0.15) },
  ]
    .filter(({ t }) => t > 0.08 && t < m.len - 0.08)
    .sort((a, b) => Number(b.voisin) - Number(a.voisin));
  return { kind: 'prise20', usage, places: bords.map(({ t }) => ({ wall: m.wall, along: t, side: m.side, height: BAS, ou: 'voisin' as const })) };
}

/** Cette prise est-elle celle de cet appareil ? Même sigle, et à portée de son cordon. */
export function dessert(f: { wallId: string; along: number; usage?: string }, o: Appareil, murs: readonly WallSeg[], sol: number): boolean {
  if (!f.usage || f.usage !== alimentationDe(o, sol)?.usage) return false;
  const w = murs.find((x) => x.id === f.wallId);
  if (!w) return false;
  const m = lireLeMur(w, centreDe(o));
  const e = empriseAuMur(o, m);
  const c: Pt = centreDe(o);
  const p = { x: w.a.x + m.u.x * f.along, z: w.a.z + m.u.z * f.along };
  return Math.hypot(p.x - c.x, p.z - c.z) < 1.5 && f.along > e.t0 - 0.6 && f.along < e.t1 + 0.6 && e.jour < 0.6;
}
