/**
 * UNE COTE TAPÉE NE DÉFAIT PAS LE LOGEMENT.
 *
 * Constat (02/01/2027) : 5,73 tapé au séjour du T3 emmenait la chambre 2 et
 * laissait l'entrée. Chaque pièce avait gardé sa taille, et un vide de quarante
 * centimètres passait entre les deux, porte comprise. La taille ne suffit pas :
 * ce qui se touchait doit se toucher, et chaque porte donner où elle donnait.
 */
import { perceeDans, peutApprocher } from './apresLeGeste';
import { checkPlan } from './diagnostics';
import { insidePoly, niveauDe, piecesSansNom, pointOnSeg, segLength, type Pt, type WallSeg } from './floorplan';
import type { Axe } from './retailler';

type Piece = { id: string; name?: string; wallIds?: string[]; niveau?: number };
interface Plan {
  walls: WallSeg[];
  rooms: Piece[];
  openings: WallSeg[];
}

/** Entre deux pièces, au-delà : une cour, un décroché de façade, pas un mur. */
const PLUS_QU_UN_MUR = 0.35;

const proche = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 3e-3;

const AXES = ['x', 'z'] as const;

/** Deux murs d'aplomb l'un sur l'autre, à moins de `pres`, sur plus de trois centimètres. Le contrôle du plan ne voit que les longs. */
const lUnSurLAutre = (v: WallSeg, w: WallSeg, pres: number): boolean =>
  AXES.some((k) => {
    const o = k === 'x' ? 'z' : 'x';
    const commun = Math.min(Math.max(v.a[k], v.b[k]), Math.max(w.a[k], w.b[k])) - Math.max(Math.min(v.a[k], v.b[k]), Math.min(w.a[k], w.b[k]));
    return commun > 0.03 && Math.abs(v.a[o] - w.a[o]) < pres && Math.abs(v.b[o] - w.a[o]) < pres && Math.abs(w.b[o] - w.a[o]) < pres;
  });

/** Où donne chaque porte, qui touche qui, ce qui sépare deux pièces, les alertes. */
function liensDe(plan: Plan, n: number, enCours = false, deuxMurs = false) {
  const aLEtage = plan.walls.filter((w) => niveauDe(w) === n);
  // Le même tableau s'il n'y a qu'un étage : ce qu'on a déjà calculé de ces murs ressert.
  const walls = aLEtage.length === plan.walls.length ? plan.walls : aLEtage;
  const rooms = plan.rooms.filter((r) => niveauDe(r) === n);
  const openings = plan.openings.filter((o) => niveauDe(o) === n);
  // Le contour seul : la place du nom coûte dix fois plus, et un plan à l'essai n'écrit aucun nom.
  const sols = piecesSansNom(walls, rooms as never).map((p) => ({ id: p.roomId, pts: p.surface?.pts ?? [] })).filter((s) => s.pts.length > 2);
  const ou = (p: Pt) => sols.find((s) => insidePoly(p, s.pts))?.id ?? '';
  const portes = new Map<string, string[]>();
  for (const o of openings) {
    const l = segLength(o);
    if (o.type === 'window' || l < 1e-6) continue;
    const v = { x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l };
    // D'un bout à l'autre : à cheval sur deux pièces, elle n'ouvre plus bien sur aucune. Et au ras du
    // mur : une fente de cinq centimètres suffit à séparer.
    const sonde = (t: number, d: number) => [d, -d].map((k) => ou({ x: o.a.x + v.x * l * t - v.z * k, z: o.a.z + v.z * l * t + v.x * k })).sort().join('|');
    portes.set(o.id, [0.1, 0.5, 0.9].flatMap((t) => [sonde(t, 0.2), sonde(t, 0.03)]));
  }
  const parId = new Map(walls.map((w) => [w.id, w]));
  const murs = walls.filter((w) => w.type === 'wall');
  const contacts = new Set<string>();
  rooms.forEach((r, i) => {
    for (const q of rooms.slice(i + 1)) {
      for (const id of r.wallIds ?? []) {
        const w = q.wallIds?.includes(id) ? parId.get(id) : undefined;
        if (w && segLength(w) > 0.02) contacts.add([r.id, q.id].sort().join('|'));
      }
    }
  });
  const ecarts = new Map<string, number>();
  for (const [k, o] of [['x', 'z'], ['z', 'x']] as const) {
    const coupes = [...new Set(sols.flatMap((s) => s.pts.map((p) => Math.round(p[o] * 1e3) / 1e3)))].sort((a, b) => a - b);
    for (let i = 1; i < coupes.length; i++) {
      if (coupes[i] - coupes[i - 1] < 0.02) continue;
      const v = (coupes[i] + coupes[i - 1]) / 2;
      const bouts = sols
        .flatMap((s) => {
          const c = s.pts
            .flatMap((p, j) => {
              const q = s.pts[(j + 1) % s.pts.length];
              return p[o] < v !== q[o] < v ? [p[k] + ((q[k] - p[k]) * (v - p[o])) / (q[o] - p[o])] : [];
            })
            .sort((a, b) => a - b);
          return c.flatMap((x, j) => (j % 2 === 0 && j + 1 < c.length ? [{ id: s.id, de: x, a: c[j + 1] }] : []));
        })
        .sort((a, b) => a.de - b.de);
      let la = bouts[0];
      for (const b of bouts.slice(1)) {
        const cle = [la.id, b.id].sort().join('|');
        if (b.de - la.a > 0.02) ecarts.set(cle, Math.max(ecarts.get(cle) ?? 0, b.de - la.a));
        if (b.a > la.a) la = b;
      }
    }
  }
  const alertes = new Map<string, number>();
  for (const i of checkPlan(walls, rooms as never, openings)) {
    // Pile l'un sur l'autre, deux bouts de mur se fondent juste après le geste (`rangerApresLeGeste`).
    const w = enCours && i.kind === 'doublon' ? parId.get(i.wallId!) : undefined;
    if (w && walls.some((v) => v !== w && [[v.a, v.b], [v.b, v.a]].some(([p, q]) => proche(p, w.a) && proche(q, w.b)))) continue;
    if (i.severity === 'alerte' || i.remettre) alertes.set(i.kind, (alertes.get(i.kind) ?? 0) + 1);
  }
  if (!enCours) alertes.set('recouvrement', murs.reduce((t, v, i) => t + murs.slice(i + 1).filter((w) => lUnSurLAutre(v, w, deuxMurs ? 5e-3 : 0.03)).length, 0));
  const enLAir = new Set(openings.filter((o) => [o.a, o.b].some((p) => !walls.some((w) => peutApprocher(p, w, 0.1) && pointOnSeg(p, w.a, w.b).dist < 0.1))).map((o) => o.id));
  return { portes, contacts, ecarts, alertes, enLAir };
}

type Liens = ReturnType<typeof liensDe>;
/**
 * LE PLAN D'AVANT NE SE RELIT PAS. Un mur tiré compare chaque image au même
 * départ : trente pièces relues deux fois par image, la poignée en tombait à
 * cinq images par seconde. Gardé pour le dernier départ seulement.
 */
let dernier: { plan: Plan; cle: string; liens: Liens } | null = null;
function liensDuDepart(plan: Plan, n: number, enCours: boolean, deuxMurs: boolean): Liens {
  const cle = `${n}|${enCours}|${deuxMurs}`;
  const d = dernier;
  if (d && d.cle === cle && d.plan.walls === plan.walls && d.plan.rooms === plan.rooms && d.plan.openings === plan.openings) return d.liens;
  const liens = liensDe(plan, n, enCours, deuxMurs);
  dernier = { plan: { walls: plan.walls, rooms: plan.rooms, openings: plan.openings }, cle, liens };
  return liens;
}
const deliees = (a: Liens, b: Liens) => [...a.portes].some(([id, cotes]) => cotes.some((c, i) => c !== b.portes.get(id)?.[i]));
/** « Cotes » à deux centimètres près : chaque pièce garde les siennes, et il y a deux murs entre elles (choix 88, voté). */
export const DEUX_MURS = 0.026;

interface Dans {
  /** Le geste n'est pas encore rangé. */
  enCours?: boolean;
  /** Voir `DEUX_MURS`. */
  deuxMurs?: boolean;
}

/** CE QUE LE PLAN N'AVAIT PAS. `grave` : une alerte, une porte en l'air, ou qui ne joint plus ses deux pièces ; `vides` : entre quelles pièces. */
export function ceQuiSeDefait(avant: Plan, apres: Plan, n: number, { enCours = false, deuxMurs = false }: Dans = {}): { grave: boolean; portes: boolean; vides: string[][] } {
  const [a, b] = [liensDuDepart(avant, n, enCours, deuxMurs), liensDe(apres, n, enCours, deuxMurs)];
  const vides: string[][] = [];
  for (const [c, e] of b.ecarts) {
    const avantCa = a.ecarts.get(c) ?? 0;
    // Plus large qu'un couloir, entre deux pièces qui ne se touchaient pas : c'est dehors.
    if (avantCa < PLUS_QU_UN_MUR && e > avantCa + (deuxMurs ? DEUX_MURS : 0.01) && (e < 1.2 || a.contacts.has(c))) vides.push(c.split('|'));
  }
  const grave =
    // Celle qui donnait dehors peut avoir glissé devant une voisine : elle mène encore quelque part.
    [...a.portes].some(([id, cotes]) => cotes.some((c, i) => !c.startsWith('|') && c !== b.portes.get(id)?.[i])) ||
    [...b.alertes].some(([c, combien]) => combien > (a.alertes.get(c) ?? 0)) ||
    [...b.enLAir].some((id) => !a.enLAir.has(id));
  return { grave, portes: deliees(a, b), vides };
}

/** UNE PORTE DÉLIÉE, UN VIDE, UNE ALERTE que le plan n'avait pas : ce geste a défait le logement. */
export function seDefait(avant: Plan, apres: Plan, n: number, dans: Dans = {}): boolean {
  const { grave, portes, vides } = ceQuiSeDefait(avant, apres, n, dans);
  return grave || portes || vides.length > 0;
}

/** Une pièce ne se rétrécit pas en deçà pour en laisser grandir une autre. */
const PLUS_ETROIT = 0.6;
/** Ni un mur commun, en deçà d'un coin à l'autre. */
const PLUS_COURT = 0.1;

/**
 * LA LIGNE AVANCE, ET TOUT CE QUI LUI TIENT LA SUIT.
 *
 * Le séjour s'allonge de quarante centimètres : la chambre et les toilettes
 * partent d'un bloc, et l'entrée, qui passe dessous, s'allonge d'autant. Chaque
 * ligne de murs en travers du mouvement avance ou reste, d'une pièce : rien ne
 * se sépare. Parmi tous les partages possibles, celui qui change la taille du
 * MOINS de pièces (une coupe minimale) ; à égalité, celui qui bouge le moins.
 *
 * `null` : un mur de biais, ou plus la place. `blocs` : les pièces qui partent
 * entières.
 */
export function avancerLaLigne<P extends Plan>(
  plan: P,
  /** Les murs qui avancent, tous sur la même ligne. */
  ligne: ReadonlySet<string>,
  fixe: Pt,
  k: Axe,
  pas: number,
  /** Celles dont on tape la cote : elles changent de toute façon. */
  mesurees: ReadonlySet<string>,
): { walls: WallSeg[]; openings: WallSeg[]; blocs: Set<string> } | null {
  const o: Axe = k === 'x' ? 'z' : 'x';
  const n = niveauDe(plan.walls.find((w) => ligne.has(w.id)));
  const murs = plan.walls.filter((w) => w.type === 'wall' && niveauDe(w) === n);
  const pieces = plan.rooms.filter((r) => niveauDe(r) === n);
  const enTravers = murs.filter((w) => Math.abs(w.a[k] - w.b[k]) < 2e-3);

  // LES LIGNES : les murs en travers, alignés et reliés bout à bout.
  const ligneDe = new Map<string, number>();
  const lignes: WallSeg[][] = [];
  for (const w of enTravers) {
    if (ligneDe.has(w.id)) continue;
    const siens = [w];
    ligneDe.set(w.id, lignes.length);
    for (let i = 0; i < siens.length; i++) {
      for (const v of enTravers) {
        if (ligneDe.has(v.id) || ![siens[i].a, siens[i].b].some((p) => proche(p, v.a) || proche(p, v.b))) continue;
        ligneDe.set(v.id, lignes.length);
        siens.push(v);
      }
    }
    lignes.push(siens);
  }
  const N = lignes.length;
  const au = lignes.map((l) => l[0].a[k]);
  const etendue = lignes.map((l) => [Math.min(...l.flatMap((w) => [w.a[o], w.b[o]])), Math.max(...l.flatMap((w) => [w.a[o], w.b[o]]))]);
  const ligneA = (p: Pt) => lignes.findIndex((l, i) => Math.abs(au[i] - p[k]) < 3e-3 && l.some((w) => pointOnSeg(p, w.a, w.b).dist < 5e-3));
  const mene = ligneDe.get([...ligne][0]);
  if (mene === undefined || [...ligne].some((id) => ligneDe.get(id) !== mene)) return null;
  const tient = ligneA(fixe);
  if (tient === mene) return null;

  // QUI ENTRAÎNE QUI. Dix mille : jamais.
  const JAMAIS = 1e4;
  const M = N + 2 * pieces.length;
  const reste = Array.from({ length: M }, () => new Array<number>(M).fill(0));
  /** Ce qu'il faut garder entre deux lignes, sur cette portée, pour que ses portes et fenêtres y tiennent. */
  const baies = (i: number, j: number, de: number, a: number) =>
    plan.openings
      .filter((b) => niveauDe(b) === n && b.a[o] > de - 0.05 && b.a[o] < a + 0.05 && Math.abs(b.a[o] - b.b[o]) < 0.05 && Math.min(b.a[k], b.b[k]) > au[i] - 0.02 && Math.max(b.a[k], b.b[k]) < au[j] + 0.02)
      .reduce((l, b) => Math.max(l, segLength(b) + 0.02), 0);
  const retenir = (i: number, j: number, mini: number) => {
    const s = au[j] - au[i];
    if (s <= 1e-3 || s - Math.abs(pas) >= Math.min(s, mini) - 1e-6) return;
    if (pas > 0) reste[i][j] = JAMAIS;
    else reste[j][i] = JAMAIS;
  };
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const [de, a] = [Math.max(etendue[i][0], etendue[j][0]), Math.min(etendue[i][1], etendue[j][1])];
      if (a - de > 0.02) retenir(i, j, Math.max(PLUS_ETROIT, baies(i, j, de, a)));
    }
  }
  // Le mur qui va de l'une à l'autre : deux pièces s'y touchent, il ne disparaît pas.
  for (const w of murs) {
    const [i, j] = w.a[k] < w.b[k] ? [ligneA(w.a), ligneA(w.b)] : [ligneA(w.b), ligneA(w.a)];
    if (!ligneDe.has(w.id) && i >= 0 && j >= 0) retenir(i, j, Math.max(PLUS_COURT, baies(i, j, w.a[o], w.a[o])));
  }
  const lignesDe = pieces.map((r) => [...new Set((r.wallIds ?? []).flatMap((id) => ligneDe.get(id) ?? []))]);
  pieces.forEach((r, i) => {
    if (mesurees.has(r.id)) return;
    const [entre, sort] = [N + 2 * i, N + 2 * i + 1];
    reste[entre][sort] = 1;
    for (const l of lignesDe[i]) {
      reste[l][entre] = JAMAIS;
      reste[sort][l] = JAMAIS;
    }
  });
  const chemin = (): { vus: Set<number>; par: Map<number, number> } => {
    const par = new Map<number, number>();
    const vus = new Set([mene]);
    for (const x of vus) {
      for (let y = 0; y < M; y++) {
        if (reste[x][y] <= 0 || vus.has(y)) continue;
        vus.add(y);
        par.set(y, x);
      }
    }
    return { vus, par };
  };
  let vu = chemin();
  for (let tours = 0; tient >= 0 && vu.vus.has(tient); tours++) {
    if (tours > pieces.length) return null;
    const pris: [number, number][] = [];
    for (let y = tient; y !== mene; y = vu.par.get(y)!) pris.push([vu.par.get(y)!, y]);
    const passe = Math.min(...pris.map(([x, y]) => reste[x][y]));
    if (passe >= JAMAIS / 2) return null;
    for (const [x, y] of pris) {
      reste[x][y] -= passe;
      reste[y][x] += passe;
    }
    vu = chemin();
  }
  const avance = (l: number) => vu.vus.has(l);

  const blocs = new Set<string>();
  pieces.forEach((r, i) => {
    const part = lignesDe[i].filter(avance).length;
    if (part === 0) return;
    if (part === lignesDe[i].length) blocs.add(r.id);
  });
  const sols = piecesSansNom(plan.walls.filter((w) => niveauDe(w) === n), pieces as never);
  const dansUnBloc = (p: Pt) => sols.some((s) => blocs.has(s.roomId) && insidePoly(p, s.surface?.pts ?? []));
  const pousse = (p: Pt): Pt => ({ ...p, [k]: p[k] + pas });
  const bouge = new Map<string, [boolean, boolean]>();
  for (const w of murs) {
    const sienne = ligneDe.get(w.id);
    const libre = !pieces.some((r) => r.wallIds?.includes(w.id));
    if (sienne !== undefined) {
      const oui = avance(sienne) || (libre && dansUnBloc({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 }));
      bouge.set(w.id, [oui, oui]);
      continue;
    }
    const [la, lb] = [ligneA(w.a), ligneA(w.b)];
    if (!libre && (la < 0 || lb < 0)) return null;
    const [a, b] = [la < 0 ? dansUnBloc(w.a) : avance(la), lb < 0 ? dansUnBloc(w.b) : avance(lb)];
    // De biais, un seul bout qui bouge la ferait pivoter.
    if (a !== b && Math.abs(w.a[o] - w.b[o]) > 2e-3) return null;
    bouge.set(w.id, [a, b]);
  }
  const walls = plan.walls.map((w) => {
    const [a, b] = bouge.get(w.id) ?? [false, false];
    return a || b ? { ...w, a: a ? pousse(w.a) : w.a, b: b ? pousse(w.b) : w.b } : w;
  });
  const neufs = new Map(walls.map((w) => [w.id, w]));
  const openings = plan.openings.map((x) => {
    const hote = niveauDe(x) === n ? murs.find((w) => perceeDans(x, w, murs)) : undefined;
    const [a, b] = (hote && bouge.get(hote.id)) ?? [false, false];
    if (!hote || (!a && !b)) return x;
    if (a && b) return { ...x, a: pousse(x.a), b: pousse(x.b) };
    // Son mur s'allonge ou se raccourcit : elle reste où elle est, ou glisse de ce qu'il faut pour y tenir.
    const m = (x.a[k] + x.b[k]) / 2;
    const la = neufs.get(hote.id)!;
    const [d, f] = [Math.min(la.a[k], la.b[k]), Math.max(la.a[k], la.b[k])];
    const demi = Math.abs(x.a[k] - x.b[k]) / 2;
    const jeu = Math.max(0, Math.min(0.05, (f - d) / 2 - demi));
    const milieu = Math.min(Math.max(m, d + demi + jeu), f - demi - jeu);
    const g = (p: Pt): Pt => ({ ...p, [k]: p[k] + milieu - m });
    return { ...x, a: g(x.a), b: g(x.b) };
  });
  return { walls, openings, blocs };
}
