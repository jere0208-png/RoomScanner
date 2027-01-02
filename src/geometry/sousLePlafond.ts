/**
 * QUAND LE PLAFOND BOUGE, CE QU'ON A CHOISI TIENT — règle du patron
 * (02/01/2027) : ce qu'une personne a choisi n'est jamais défait en silence.
 *
 * Le plafond passé à 2,10 m rabotait les fenêtres, les portes, les prises ; à
 * 2,50 m, elles restaient rabotées. « Tout le logement à 2,60 m » montait
 * aussi les murets, et effaçait le faux plafond de la salle de bains.
 *
 * Ici : ce qui dépasse descend d'abord, se raccourcit ensuite, et RETIENT ce
 * qu'il mesurait (`avantLePlafond`) ; le plafond remonté, il le retrouve. Un
 * mur plus bas que le plafond de sa pièce n'en suit pas la hauteur. Et un seul
 * mot dit ce qui a cédé (`motDuPlafond`).
 */
import type { ObjectData } from 'react-native-room-scan';
import { estUnCaisson } from './caisson';
import { FIXTURES, type Fixture } from './electrical';
import { surLaMemePlace } from './empiles';
import {
  estGardeCorps,
  hauteurLue,
  niveauDe,
  openingsOn,
  roomHeight,
  segLength,
  type AvantLePlafond,
  type WallSeg,
} from './floorplan';

/** Un meuble relevé ou posé, et ce qu'il mesurait. */
type Meuble = ObjectData & { avantLePlafond?: AvantLePlafond };

interface Piece {
  id: string;
  name?: string;
  wallIds?: string[];
  niveau?: number;
  hauteur?: number;
  plafondChoisi?: number;
  releve?: { plafond?: Parameters<typeof hauteurLue>[0] } | null;
}

const PRES = 1e-6;
/** Une fenêtre ne descend pas sous 90 cm du sol pour céder : plus bas, il lui faudrait un garde-corps. */
const ALLEGE = 0.9;
/** Un relevé bruité : à moins de quinze centimètres du plafond, un mur y va. */
const BRUIT = 0.15;
/** Plus bas que cela, c'est un muret, pas un mur mal mesuré. */
const MURET = 1.5;

const sans = <T extends object>(o: T, cle: keyof T): T => {
  const reste = { ...o };
  delete reste[cle];
  return reste;
};

/** Ce qu'elle mesurait avant que l'app ne la baisse, ou ce qu'elle mesure. */
function voulu(h: number, bas: number, m: AvantLePlafond | undefined): { h: number; bas: number } {
  const tenue = m && Math.abs(m.mis[0] - h) < PRES && Math.abs(m.mis[1] - bas) < PRES;
  return tenue ? { h: m.h, bas: m.bas } : { h, bas };
}

/** Sous ce plafond : elle descend jusqu'à `basMin`, puis se raccourcit. */
function ceder(v: { h: number; bas: number }, plafond: number, basMin: number): { h: number; bas: number } {
  if (v.bas + v.h <= plafond + PRES) return v;
  const bas = Math.min(v.bas, Math.max(Math.min(basMin, v.bas), plafond - v.h));
  const h = Math.min(v.h, Math.max(0.2, plafond - bas));
  return { h, bas: Math.max(0, Math.min(bas, plafond - h)) };
}

/** La mémoire à garder : aucune quand rien n'a cédé, et le plan redevient celui d'avant. */
const memoire = (v: { h: number; bas: number }, mis: { h: number; bas: number }): AvantLePlafond | undefined =>
  Math.abs(v.h - mis.h) < PRES && Math.abs(v.bas - mis.bas) < PRES ? undefined : { h: v.h, bas: v.bas, mis: [mis.h, mis.bas] };

/** La chose et sa mémoire : le même objet si rien n'a bougé. */
function avecMemoire<T extends { avantLePlafond?: AvantLePlafond }>(avant: T, change: Partial<T> | null, m: AvantLePlafond | undefined): T {
  if (!change && !m && !avant.avantLePlafond) return avant;
  const neuf = { ...avant, ...change };
  return m ? { ...neuf, avantLePlafond: m } : sans(neuf, 'avantLePlafond');
}

/** Un mur à cette hauteur, son pied où il est. */
export const murDeHauteur = (w: WallSeg, height: number): WallSeg =>
  Math.abs(w.height - height) < PRES ? w : { ...w, height, yCenter: w.yCenter + (height - w.height) / 2 };

/** Le plafond que disent ces murs, sans les murets : une terrasse n'en a parfois qu'un. */
const hauteurDesMurs = (murs: WallSeg[]): number => {
  const hauts = murs.filter((x) => !estGardeCorps(x) && x.height >= MURET);
  return roomHeight(hauts.length > 0 ? hauts : murs);
};

/**
 * CE MUR RESTE-T-IL À SA HAUTEUR QUAND LE PLAFOND BOUGE ? Un muret, le muret
 * d'un garde-corps, un mur qu'on a réglé plus bas (`hauteurAPart`) ne vont pas
 * au plafond. Un relevé bruité de quelques centimètres, lui, suit.
 * `pieces` : celles qu'il borde ; un mur de personne se compare à tout l'étage.
 */
export function resteASaHauteur(w: WallSeg, walls: readonly WallSeg[], rooms: readonly Piece[]): boolean {
  if (estGardeCorps(w)) return w.height <= 1.3;
  const pieces = rooms.filter((r) => r.wallIds?.includes(w.id));
  const plafondDe = (r: Piece) => Math.min(r.hauteur ?? Infinity, hauteurDesMurs(walls.filter((x) => r.wallIds?.includes(x.id))));
  const voisines = pieces.length > 0 ? pieces : rooms.filter((r) => niveauDe(r) === niveauDe(w));
  if (voisines.length === 0) return false;
  const ref = Math.min(...voisines.map(plafondDe));
  return w.height < ref - (w.hauteurAPart ? 1e-3 : BRUIT);
}

/**
 * LES MURS SOUS LE NOUVEAU PLAFOND. Ceux qui y vont le suivent ; ceux qui
 * restent plus bas gardent leur hauteur, cèdent si le plafond passe dessous, et
 * la retrouvent quand il remonte.
 */
export function mursSousLePlafond(walls: WallSeg[], rooms: readonly Piece[], height: number, touche: (w: WallSeg) => boolean): WallSeg[] {
  return walls.map((w) => {
    if (!touche(w)) return w;
    const v = voulu(w.height, 0, w.avantLePlafond);
    const aCede = v.h !== w.height;
    const mis = { h: aCede || resteASaHauteur(w, walls, rooms) ? Math.min(v.h, height) : height, bas: 0 };
    return avecMemoire(murDeHauteur(w, mis.h), null, mis.h < v.h && (aCede || w.hauteurAPart) ? memoire(v, mis) : undefined);
  });
}

/**
 * CE QUI TIENT À CES MURS PASSE SOUS LEUR PLAFOND, et y retrouve sa place.
 *
 * On reçoit les murs dans leur hauteur NEUVE, le sol où il était. Une porte
 * relie deux pièces : elle passe sous le plus bas des deux plafonds, même si
 * son mur, mitoyen, garde la hauteur de la voisine (agent testeur PLAN 2D).
 */
export function rangerSousLePlafond(
  murs: readonly WallSeg[],
  rooms: readonly Piece[],
  fixtures: Fixture[],
  openings: WallSeg[],
  /** La pièce qui a cet appareil devant elle : sur un mur mitoyen, c'est SON plafond qui compte. */
  pieceDe: (f: Fixture) => string | null | undefined = () => null,
): { fixtures: Fixture[]; openings: WallSeg[] } {
  const parId = new Map(murs.map((w) => [w.id, w]));
  const murDe = new Map<string, WallSeg>();
  for (const w of murs) {
    // Les baies de SON niveau : une chambre de l'étage mise à 2,20 rabotait
    // les fenêtres du séjour en dessous (revue « Léa »).
    for (const o of openingsOn([w], openings.filter((x) => niveauDe(x) === niveauDe(w)))) murDe.set(o.id, w);
  }
  const fauxPlafond = new Map(rooms.flatMap((r) => (r.hauteur === undefined ? [] : [[r.id, r.hauteur] as const])));
  const auDessus = (w: WallSeg) =>
    Math.min(w.height, ...rooms.flatMap((r) => (r.wallIds?.includes(w.id) && r.hauteur !== undefined ? [r.hauteur] : [])));
  return {
    fixtures: fixtures.map((f) => {
      const w = parId.get(f.wallId ?? '');
      if (!w) return f;
      // C'est son AXE qu'on range, pas son bord : un appareil a une taille. Et il se compte DEPUIS LE SOL, pas dans le repère du relevé.
      const demi = (FIXTURES[f.kind]?.h ?? 0.1) / 2;
      const plafond = Math.min(w.height, fauxPlafond.get(pieceDe(f) ?? '') ?? Infinity);
      const v = voulu(0, f.height, f.avantLePlafond);
      const bas = v.bas <= plafond - demi ? v.bas : Math.max(demi, plafond - demi);
      return avecMemoire(f, bas === f.height ? null : { height: bas }, memoire(v, { h: 0, bas }));
    }),
    openings: openings.map((o) => {
      const w = murDe.get(o.id);
      if (!w) return o;
      const sol = w.yCenter - w.height / 2;
      const base = o.yCenter - o.height / 2 - sol;
      const v = voulu(o.height, base, o.avantLePlafond);
      const mis = ceder(v, auDessus(w), o.type === 'window' ? ALLEGE : Infinity);
      const bouge = Math.abs(mis.h - o.height) > PRES || Math.abs(mis.bas - base) > PRES;
      return avecMemoire(o, bouge ? { height: mis.h, yCenter: sol + mis.bas + mis.h / 2 } : null, memoire(v, mis));
    }),
  };
}

/**
 * LES MEUBLES AUSSI. Un meuble haut descend, sans toucher celui du dessous ;
 * une armoire ou un placard se raccourcit ; ce qui est posé dessus suit.
 * `hauteur(roomId)` : le nouveau plafond, `null` pour une pièce qui ne change
 * pas. Le caisson a sa règle à lui (`recollerLesCaissons`).
 */
export function meublesSousLePlafond(
  objects: Meuble[],
  walls: readonly WallSeg[],
  rooms: readonly Piece[],
  hauteur: (roomId: string) => number | null,
): Meuble[] {
  const neufs = new Map<string, Meuble>();
  for (const r of rooms) {
    const h = hauteur(r.id);
    const siens = h === null ? [] : walls.filter((w) => r.wallIds?.includes(w.id));
    if (h === null || siens.length === 0) continue;
    const sol = Math.min(...siens.map((w) => w.yCenter - w.height / 2));
    const basDe = (o: Meuble) => o.transform[13] - o.height / 2 - sol;
    const ici = objects.filter((o) => o.roomId === r.id && !estUnCaisson(o));
    // Rien ne dépasse et rien n'a cédé : aucun calcul.
    if (!ici.some((o) => o.avantLePlafond || basDe(o) + o.height > h + PRES)) continue;
    // Du sol vers le plafond : celui du dessous est déjà à sa place.
    for (const o of [...ici].sort((p, q) => basDe(p) - basDe(q))) {
      const base = basDe(o);
      const v = voulu(o.height, base, o.avantLePlafond);
      let plancher = 0;
      let porteur: Meuble | null = null;
      for (const x of ici) {
        if (x === o) continue;
        const haut = voulu(x.height, basDe(x), x.avantLePlafond);
        if (haut.bas + haut.h > v.bas + 0.06 || !surLaMemePlace(o, x)) continue;
        const la = neufs.get(x.id) ?? x;
        plancher = Math.max(plancher, basDe(la) + la.height);
        if (Math.abs(haut.bas + haut.h - v.bas) < 0.02) porteur = x;
      }
      const pose = porteur ? { h: v.h, bas: Math.min(v.bas, plancher) } : v;
      // Au sol, il ne descend pas ; accroché, il garde du jour au-dessus du plan de travail.
      const mis = ceder(pose, h, porteur ? pose.bas : v.bas < 0.05 ? v.bas : Math.min(v.bas, plancher > 0 ? plancher + 0.35 : 0));
      const bouge = Math.abs(mis.h - o.height) > PRES || Math.abs(mis.bas - base) > PRES;
      const t = [...o.transform];
      t[13] = sol + mis.bas + mis.h / 2;
      const neuf = avecMemoire(o, bouge ? { height: mis.h, transform: t } : null, memoire(v, mis));
      if (neuf !== o) neufs.set(o.id, neuf);
    }
  }
  return neufs.size > 0 ? objects.map((o) => neufs.get(o.id) ?? o) : objects;
}

/** La hauteur que la pièce porte à elle, et non à ses murs. */
export const hauteurPropre = (r: Piece, murs: readonly WallSeg[], height: number): number | undefined => {
  const lue = hauteurLue(r.releve?.plafond);
  // Le LiDAR a lu un plafond, la personne en dit un autre : c'est le sien qui vaut.
  if (lue !== undefined && Math.abs(lue - height) > 0.005) return height;
  // Ses murs la disent déjà : un muret n'y change rien, un mur mitoyen plus haut, si.
  const dite = murs.every((w) => w.height <= height + PRES) && Math.abs(roomHeight([...murs]) - height) < PRES;
  return dite ? undefined : height;
};

/**
 * LES PIÈCES DONT LE PLAFOND A ÉTÉ CHOISI PLUS BAS que le reste de l'étage :
 * « Tout le logement à 2,60 m » les laisse, et le dit.
 */
export function fauxPlafondsGardes(walls: readonly WallSeg[], rooms: readonly Piece[], niveau: number, height: number): Map<string, number> {
  const ici = rooms.filter((r) => niveauDe(r) === niveau);
  const plafonds = new Map(
    ici.map((r) => {
      const murs = walls.filter((w) => r.wallIds?.includes(w.id));
      return [r.id, { h: r.hauteur ?? hauteurLue(r.releve?.plafond) ?? hauteurDesMurs(murs), l: murs.reduce((t, w) => t + segLength(w), 0) }] as const;
    }),
  );
  const out = new Map<string, number>();
  for (const r of ici) {
    const { h } = plafonds.get(r.id)!;
    const choisi = r.hauteur ?? r.plafondChoisi;
    if (choisi === undefined || Math.abs(choisi - h) > 0.005 || h >= height - 0.01) continue;
    // La hauteur courante du reste de l'étage : la médiane, au poids des murs.
    const autres = ici.filter((x) => x !== r).map((x) => plafonds.get(x.id)!).sort((p, q) => p.h - q.h);
    const total = autres.reduce((t, x) => t + x.l, 0);
    let cumul = 0;
    const courante = autres.find((x) => (cumul += x.l) >= total / 2 - 1e-9)?.h;
    if (courante !== undefined && h < courante - 0.01) out.set(r.id, h);
  }
  return out;
}

interface Plan {
  walls: readonly WallSeg[];
  openings: readonly WallSeg[];
  fixtures: readonly Fixture[];
  objects: readonly Meuble[];
  rooms: readonly Piece[];
}

const enMetres = (m: number) => `${m.toFixed(2).replace('.', ',')}\u00a0m`;
const liste = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}`);

/**
 * LE MOT, UN SEUL, sur ce que ce plafond a fait céder ou laissé de côté.
 * `null` : rien que la personne n'ait demandé. `gardees` : les pièces dont le
 * faux plafond est resté, qu'un appui peut mettre comme les autres.
 */
export function motDuPlafond(avant: Plan, apres: Plan, gardees: ReadonlyMap<string, number> = new Map()): string | null {
  const baisse = <T extends { id: string; avantLePlafond?: AvantLePlafond }>(p: readonly T[], q: readonly T[]) => {
    const la = new Map(p.map((x) => [x.id, x]));
    const dessus = (m: AvantLePlafond) => m.mis[0] + m.mis[1];
    return q.filter((x) => {
      const m = x.avantLePlafond;
      const d = la.get(x.id)?.avantLePlafond;
      return !!m && dessus(m) < (d ? dessus(d) : m.h + m.bas) - PRES;
    });
  };
  const baies = baisse(avant.openings, apres.openings);
  const compte = (n: number, un: string) => (n === 0 ? [] : [`${n} ${un}${n > 1 ? 's' : ''}`]);
  const choses = [
    ...compte(baies.filter((o) => o.type === 'window').length, 'fenêtre'),
    ...compte(baies.filter((o) => o.type === 'door').length, 'porte'),
    ...compte(baies.filter((o) => o.type === 'opening').length, 'passage'),
    ...compte(baisse(avant.objects, apres.objects).length, 'meuble'),
    ...compte(baisse(avant.fixtures, apres.fixtures).length, 'appareil'),
    ...compte(baisse(avant.walls, apres.walls).length, 'mur'),
  ];
  const phrases: string[] = [];
  const noms = [...gardees].flatMap(([id, h]) => {
    const r = apres.rooms.find((x) => x.id === id);
    return r ? [`${r.name || 'Une pièce'} à ${enMetres(h)}`] : [];
  });
  if (noms.length > 2) phrases.push(`${noms.length} faux plafonds gardés.`);
  else if (noms.length > 0) phrases.push(`${liste(noms)} : faux plafond gardé.`);
  if (choses.length > 0) {
    const n = choses.reduce((t, c) => t + Number(c.split(' ')[0]), 0);
    const feminin = choses.every((c) => /fenêtre|porte/.test(c));
    phrases.push(`${liste(choses)} ${feminin ? 'baissée' : 'baissé'}${n > 1 ? 's' : ''} sous le plafond.`);
  }
  return phrases.length > 0 ? phrases.join(' ') : null;
}
