/**
 * LES REPÈRES DU TABLEAU, GARDÉS AVEC LE PLAN — C1, C2…, ID1, ID2…
 *
 * Un électricien les imprime et les colle : étiquettes du tableau, gaines,
 * boîtes. Tirés du rang dans la liste, ils glissaient dès qu'on ajoutait une
 * prise 20 A au milieu : « C4 » devenait « C5 », et l'étiquette mentait.
 *
 * La règle, ici et nulle part ailleurs :
 *   - un numéro écrit (plan enregistré ou sorti) ne change plus jamais ;
 *   - un circuit ajouté prend le numéro d'après le plus grand ;
 *   - un circuit retiré laisse son trou, et le retrouve s'il revient ;
 *   - un appareil reste sur son circuit, un circuit sous son différentiel.
 *
 * Tant qu'un plan n'a jamais été ni enregistré ni sorti, il n'a pas de repères
 * gardés : rien n'est encore écrit nulle part, le tableau se forme librement.
 */
import type { Circuit, CircuitNature, Differential } from './nfc15100';

/** Un circuit tel qu'on l'a numéroté. */
export interface RepereDeCircuit {
  /** « C4 » : 4. */
  n: number;
  nature: CircuitNature;
  /** Son libellé : « Prises 2 » reste « Prises 2 » quand « Prises 1 » s'en va. */
  nom: string;
  /** Ses appareils, muraux et de plafond : c'est à eux qu'on le reconnaît. */
  dans: string[];
  /** Le numéro du différentiel qui le protège. */
  id?: number;
  /** Retiré du plan : le numéro reste pris. */
  hors?: true;
}

export interface RepereDeDifferentiel {
  /** « ID2 » : 2. */
  n: number;
  type: 'A' | 'AC';
  /** Celui d'un seul circuit (la borne de recharge). */
  propre?: true;
  hors?: true;
}

/** Ce que le plan garde. Une version d'avant l'ignore et le laisse en place. */
export interface Reperes {
  circuits: RepereDeCircuit[];
  differentiels: RepereDeDifferentiel[];
  /**
   * LES PLUS GRANDS NUMÉROS ÉCRITS, au dernier enregistrement ou à la dernière
   * sortie. Au-delà, un numéro n'a paru qu'à l'écran : retiré, il se redonne.
   */
  fixe: { c: number; d: number };
}

const MAX_PAR_DIFFERENTIEL = 8;

/** Les repères d'un plan lu sur le disque, ou rien s'ils sont illisibles. */
export function reperesLus(x: unknown): Reperes | null {
  const r = x as Reperes | null | undefined;
  const nombre = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  if (!r || !Array.isArray(r.circuits) || !Array.isArray(r.differentiels)) return null;
  if (!nombre(r.fixe?.c) || !nombre(r.fixe?.d)) return null;
  if (!r.circuits.every((c) => nombre(c?.n) && Array.isArray(c.dans)) || !r.differentiels.every((d) => nombre(d?.n))) return null;
  return r;
}

/** Ce qui fait l'identité d'un circuit : ses appareils ; la VMC n'en a pas, son nom la dit. */
function membres(c: Pick<Circuit, 'fixtureIds' | 'ceilingIds' | 'label'>): string[] {
  const siens = [...c.fixtureIds, ...(c.ceilingIds ?? [])];
  return siens.length > 0 ? siens : [c.label];
}

/**
 * OÙ CHAQUE APPAREIL EST DÉJÀ CÂBLÉ, pour les circuits de cette nature : le
 * numéro est écrit, l'appareil n'en change plus.
 */
export function dejaCables(reperes: Reperes | null | undefined, nature: CircuitNature): Map<string, number> {
  const out = new Map<string, number>();
  for (const c of reperes?.circuits ?? []) {
    if (c.hors || c.nature !== nature || c.n > reperes!.fixe.c) continue;
    for (const id of c.dans) out.set(id, c.n);
  }
  return out;
}

/**
 * RÉPARTIR SANS DÉPLACER : chacun reste sur le circuit où il est câblé, les
 * nouveaux prennent la place libre — d'abord auprès de leur pièce, sinon sur
 * le dernier circuit entamé — et ce qui ne tient plus se répartit à part.
 */
export function sansDeplacer<T extends { id: string }>(
  liste: T[],
  max: number,
  poids: (x: T) => number,
  deja: Map<string, number>,
  pieceDe: (x: T) => string | undefined,
): { lots: T[][]; reste: T[] } {
  const pese = (x: T) => Math.max(1, poids(x));
  const charge = (l: T[]) => l.reduce((t, x) => t + pese(x), 0);
  const parNumero = new Map<number, T[]>();
  const aPlacer: T[] = [];
  for (const x of liste) {
    const n = deja.get(x.id);
    const lot = n === undefined ? undefined : (parNumero.get(n) ?? []);
    if (!lot || (lot.length > 0 && charge(lot) + pese(x) > max)) aPlacer.push(x);
    else parNumero.set(n!, [...lot, x]);
  }
  const lots = [...parNumero].sort((a, b) => a[0] - b[0]).map(([, l]) => l);
  const reste: T[] = [];
  for (const x of aPlacer) {
    const libres = lots.filter((l) => charge(l) + pese(x) <= max);
    const piece = pieceDe(x);
    const lot = libres.find((l) => piece !== undefined && l.some((y) => pieceDe(y) === piece)) ?? libres[libres.length - 1];
    if (lot) lot.push(x);
    else reste.push(x);
  }
  return { lots, reste };
}

/** « Prises 2 » : la famille et le rang. « Cuisson — Chambre 2 » n'en est pas un : c'est la pièce. */
const famille = (nom: string) => (nom.includes(' — ') ? null : /^(.*) (\d+)$/.exec(nom));

/**
 * CHAQUE CIRCUIT REPREND SON NUMÉRO, et la liste se lit dans l'ordre des
 * numéros. Sans repères gardés, elle reste telle quelle : C1, C2… sont alors
 * les rangs.
 */
export function numeroter(circuits: Circuit[], reperes: Reperes | null | undefined): Circuit[] {
  if (!reperes) return circuits;
  const dedans = circuits.map((c) => new Set(membres(c)));
  /*
    QUI EST QUI — le plus d'appareils en commun l'emporte, mais la nature
    d'abord : une plaque RJ45 + prise est sur deux circuits, et les prises ne
    prennent pas le numéro des courants faibles. Un numéro retiré ne revient
    qu'à un circuit de sa nature : la plaque remise à la place d'un radiateur
    n'hérite pas du sien. Et un numéro ÉCRIT passe avant un numéro seulement
    vu : quand un ajout le rejoint, c'est l'étiquette collée qui reste.
  */
  const vu = (r: RepereDeCircuit) => (r.n > reperes.fixe.c ? 1 : 0);
  const paires = circuits
    .flatMap((c, i) =>
      reperes.circuits.map((r) => ({
        i,
        r,
        communs: r.dans.filter((x) => dedans[i].has(x)).length,
        rang: r.nature === c.nature ? (r.hors ? 1 : 0) : 2,
      })),
    )
    .filter(({ i, r, communs, rang }) => communs > 0 && (rang < 2 || (!r.hors && r.nature !== 'vdi' && circuits[i].nature !== 'vdi')))
    .sort((a, b) => a.rang - b.rang || vu(a.r) - vu(b.r) || b.communs - a.communs || a.r.n - b.r.n || a.i - b.i);
  const trouve = new Map<number, RepereDeCircuit>();
  const pris = new Set<RepereDeCircuit>();
  for (const { i, r } of paires) {
    if (trouve.has(i) || pris.has(r)) continue;
    trouve.set(i, r);
    pris.add(r);
  }
  // Le numéro d'un circuit disparu avant d'avoir été écrit se redonne.
  let suivant = Math.max(reperes.fixe.c, 0, ...[...pris].map((r) => r.n));
  const nomsPris = new Set([...pris].map((r) => r.nom));
  const out = circuits.map((c, i): Circuit => {
    const r = trouve.get(i);
    const n = r?.n ?? (suivant += 1);
    let label = c.label;
    const f = famille(c.label);
    if (r && f && famille(r.nom)?.[1] === f[1]) label = r.nom;
    else if (f) {
      let k = Number(f[2]);
      while (nomsPris.has(`${f[1]} ${k}`)) k += 1;
      label = `${f[1]} ${k}`;
      nomsPris.add(label);
    }
    // L'identifiant suit le numéro : la sélection et le métré ne glissent pas non plus.
    return { ...c, label, numero: n, id: `c${n}` };
  });
  return out.sort((a, b) => a.numero! - b.numero!);
}

/** Un différentiel numéroté, avec les circuits qu'il garde. */
export interface DifferentielGarde {
  n: number;
  type: 'A' | 'AC';
  propre: boolean;
  /** Son rang parmi ceux de son type, retirés compris : « Différentiel type AC 2 » reste le 2. */
  rang: number;
  circuits: Circuit[];
}

/**
 * CHAQUE CIRCUIT RESTE SOUS SON DIFFÉRENTIEL. Un nouveau va sous le moins
 * chargé qui l'accepte, huit au plus ; sinon un différentiel s'ajoute, au
 * numéro d'après. Si la surface en demande un de plus sans circuit nouveau, il
 * s'ajoute vide : prendre un circuit à un autre ferait mentir deux étiquettes.
 */
export function repartirSousLesGardes(circuits: Circuit[], reperes: Reperes, minimumAC: number): DifferentielGarde[] {
  type Lot = { n: number; type: 'A' | 'AC'; propre: boolean; circuits: Circuit[] };
  const sous = new Map(reperes.circuits.map((r) => [r.n, r.id]));
  // Un circuit qui revient retrouve le sien, même retiré avec lui.
  const attendus = new Set(circuits.map((c) => sous.get(c.numero ?? 0)));
  const lots: Lot[] = reperes.differentiels
    .filter((d) => !d.hors || attendus.has(d.n))
    .map((d) => ({ n: d.n, type: d.type, propre: !!d.propre, circuits: [] }));
  let suivant = Math.max(reperes.fixe.d, 0, ...lots.map((l) => l.n));
  const neuf = (type: 'A' | 'AC', propre = false): Lot => {
    const lot: Lot = { n: (suivant += 1), type, propre, circuits: [] };
    lots.push(lot);
    return lot;
  };
  const typeDe = (c: Circuit) => (c.nature === 'cuisson' || c.nature === 'specialise' ? 'A' : 'AC');
  const proteges = circuits.filter((c) => c.nature !== 'vdi');
  const aPlacer: Circuit[] = [];
  for (const c of proteges) {
    const lot = lots.find((l) => l.n === sous.get(c.numero ?? 0));
    // Ce qui exige un type A ne reste pas derrière un type AC, même câblé.
    const convient = lot && lot.propre === !!c.differentielPropre && (lot.type === 'A' || typeDe(c) === 'AC');
    if (convient) lot.circuits.push(c);
    else aPlacer.push(c);
  }
  const nbAC = proteges.filter((c) => !c.differentielPropre && typeDe(c) === 'AC').length;
  const deTypeAC = () => lots.filter((l) => l.type === 'AC');
  const ilEnManque = () => deTypeAC().length < Math.min(minimumAC, nbAC);
  for (const c of aPlacer) {
    if (c.differentielPropre) {
      neuf('A', true).circuits.push(c);
      continue;
    }
    const type = typeDe(c);
    const libres = lots.filter((l) => l.type === type && !l.propre && l.circuits.length < MAX_PAR_DIFFERENTIEL);
    const moins = libres.sort((a, b) => a.circuits.length - b.circuits.length || a.n - b.n)[0];
    (moins && !(type === 'AC' && ilEnManque()) ? moins : neuf(type)).circuits.push(c);
  }
  while (ilEnManque()) neuf('AC');
  if (!lots.some((l) => l.type === 'A' && !l.propre)) neuf('A');
  // Vidé, un différentiel s'en va — sauf s'il fait le nombre que la norme demande.
  const vifs = lots.filter((l) => {
    if (l.circuits.length > 0) return true;
    if (l.propre) return false;
    const pleins = lots.filter((x) => x !== l && x.type === l.type && !x.propre && (x.circuits.length > 0 || x.n < l.n)).length;
    return pleins < (l.type === 'A' ? 1 : Math.min(minimumAC, nbAC));
  });
  const connus = [...reperes.differentiels.filter((d) => !d.propre), ...lots.filter((l) => !l.propre)];
  return vifs
    .sort((a, b) => a.n - b.n)
    .map((l) => ({ ...l, rang: new Set(connus.filter((x) => x.type === l.type && x.n <= l.n).map((x) => x.n)).size }));
}

/**
 * CE QUE LE PLAN GARDE MAINTENANT. `ecrire` : on enregistre ou on sort un
 * document, les numéros deviennent définitifs. Sans repères gardés et sans
 * écrire, rien ne se garde encore. Rend le même objet quand rien ne change.
 */
export function suivreLesReperes(
  circuits: Circuit[],
  differentiels: Differential[],
  avant: Reperes | null | undefined,
  ecrire: boolean,
): Reperes | null {
  if (!avant && !ecrire) return null;
  if (!avant && circuits.length === 0) return null;
  const sousQui = new Map<string, number>();
  const diffs = differentiels.map((d, i): RepereDeDifferentiel => {
    const n = d.numero ?? i + 1;
    for (const id of d.circuitIds ?? []) sousQui.set(id, n);
    return { n, type: d.type, ...(d.propre ? { propre: true as const } : {}) };
  });
  const vifs = circuits.map((c, i): RepereDeCircuit => {
    const id = sousQui.get(c.id);
    return { n: c.numero ?? i + 1, nature: c.nature, nom: c.label, dans: membres(c), ...(id ? { id } : {}) };
  });
  const garder = <T extends { n: number; hors?: true }>(neufs: T[], anciens: T[], fixe: number): T[] => {
    const la = new Set(neufs.map((x) => x.n));
    const partis = anciens.filter((x) => !la.has(x.n) && x.n <= fixe).map((x) => ({ ...x, hors: true as const }));
    return [...neufs, ...partis].sort((a, b) => a.n - b.n);
  };
  const fixe = avant?.fixe ?? { c: 0, d: 0 };
  const out: Reperes = {
    circuits: garder(vifs, avant?.circuits ?? [], fixe.c),
    differentiels: garder(diffs, avant?.differentiels ?? [], fixe.d),
    fixe,
  };
  if (ecrire) {
    out.fixe = {
      c: Math.max(fixe.c, ...out.circuits.map((c) => c.n)),
      d: Math.max(fixe.d, ...out.differentiels.map((d) => d.n)),
    };
  }
  return avant && JSON.stringify(out) === JSON.stringify(avant) ? avant : out;
}

/**
 * « ANNULER » REND LES NUMÉROS D'AVANT, PAS LE DROIT DE LES REDONNER : un
 * numéro enregistré ou imprimé entre-temps reste pris.
 */
export function rendreLesReperes(rendus: Reperes | null | undefined, actuels: Reperes | null): Reperes | null {
  if (!rendus || !actuels) return rendus ?? actuels;
  const fixe = { c: Math.max(rendus.fixe.c, actuels.fixe.c), d: Math.max(rendus.fixe.d, actuels.fixe.d) };
  return fixe.c === rendus.fixe.c && fixe.d === rendus.fixe.d ? rendus : { ...rendus, fixe };
}
