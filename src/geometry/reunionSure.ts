/**
 * RÉUNIR NE COÛTE JAMAIS UNE PIÈCE. Posée à côté, la pièce suivante était
 * entière ; réunie, elle pouvait ouvrir le coin d'une autre, qui perdait son
 * sol. Chaque pièce fermée d'un scan doit donc se retrouver au plan, à sa
 * place : sinon on referme le coin que la réunion a ouvert, puis on se passe de
 * la remise en place, et en dernier la pièce se pose à côté, comme avant.
 */
import type { ScanResult } from 'react-native-room-scan';
import { pointInPolygon } from './appearance';
import { detectRooms, loopAreaM2, mergeColinear, piecesSansNom, sansEclats, segLength, splitAtJunctions, toSegment, type Pt, type WallSeg } from './floorplan';
import { releveSoude } from './logique';
import { meublesDuDernier, meublesRefuses, type MeublesConnus } from './meublesDesScans';
import { auxNomsDesScans } from './nomsDesScans';
import { ecartsDuRaccord, placeProuvee, recaler, type EcartsDuRaccord, type VuDuPassage } from './passagesRecales';
import { trajetDe } from './traversee';

/** Où est allée la pièce suivante, et pourquoi pas au plan. */
export type IssueDuRaccord = 'reunie' | 'contreLeMur' | 'aCote';
export type Pourquoi = 'regles' | 'seule' | 'autrePlan' | 'corrige' | 'retire' | 'pieceDuPlan' | 'placee' | 'vide';
/** CE QUE LE PLAN A FAIT DE LA PIÈCE SUIVANTE : `mesures.reprises.raccord.plan`, au diagnostic (lu par `tools/diagnostics/raccord.js`). */
export interface RaccordDuPlan extends Partial<DitDeLaReunion> {
  issue: IssueDuRaccord;
  pourquoi?: Pourquoi;
  /** Les corrections faites à la main : combien, et de combien la plus mauvaise a bougé (mm). */
  corriges?: { murs: number; baies: number; bouge: number };
}

/** Un coin du scan reste un coin : ses deux murs se cherchent jusque-là (m). */
const COIN = 0.45;
/** La même pièce, à douze centimètres près sur son tour ; un WC a beaucoup de tour pour peu de sol. */
const TOUR = 0.12;

const unite = (w: WallSeg): Pt => {
  const l = segLength(w) || 1;
  return { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
};
const loin = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z);
const croix = (p: Pt, q: Pt) => p.x * q.z - p.z * q.x;

type Releve = { walls: WallSeg[]; openings: WallSeg[] };
/** Le tour de chaque pièce fermée. */
export const contours = ({ walls, openings }: Releve): Pt[][] => {
  const pieces = detectRooms(walls, undefined, openings);
  return piecesSansNom(walls, pieces.map((p, i) => ({ id: `${i}`, name: '', wallIds: p.wallIds })))
    .flatMap((p) => (p.surface?.exact ? [p.surface.pts] : []));
};
const soudes = (s: WallSeg[]) => releveSoude(s.filter((w) => w.type === 'wall'), s.filter((w) => w.type !== 'wall'));

/** La part de `a` qui est dans `b`, et de `b` dans `a`, à dix centimètres près. */
export function partage(a: Pt[], b: Pt[]): { a: number; b: number; union: number } {
  // Chaque pièce se compare à toutes les autres, et la plupart sont à l'autre bout du logement : rien à compter.
  const loinEn = (k: 'x' | 'z') => {
    const [p, q] = [a.map((c) => c[k]), b.map((c) => c[k])];
    return Math.max(...p) < Math.min(...q) || Math.max(...q) < Math.min(...p);
  };
  if (loinEn('x') || loinEn('z')) return { a: 0, b: 0, union: 0 };
  const tous = [...a, ...b];
  const [x0, x1] = [Math.min(...tous.map((p) => p.x)), Math.max(...tous.map((p) => p.x))];
  const [z0, z1] = [Math.min(...tous.map((p) => p.z)), Math.max(...tous.map((p) => p.z))];
  let [na, nb, deux] = [0, 0, 0];
  for (let x = x0 + 0.05; x < x1; x += 0.1) {
    for (let z = z0 + 0.05; z < z1; z += 0.1) {
      const [ia, ib] = [pointInPolygon({ x, z }, a), pointInPolygon({ x, z }, b)];
      if (ia) na++;
      if (ib) nb++;
      if (ia && ib) deux++;
    }
  }
  return { a: na ? deux / na : 0, b: nb ? deux / nb : 0, union: na + nb - deux ? deux / (na + nb - deux) : 0 };
}

/** Combien de pièces fermées ne sont plus au plan. `ditEntier` : vues par l'iPhone, donc peut-être un bout d'une autre. */
export function perdues(vues: Pt[][], plan: Pt[][], ditEntier = true): number {
  const tenue = (c: Pt[]) => {
    const tour = c.reduce((t, p, i) => t + loin(p, c[(i + 1) % c.length]), 0);
    const seuil = 1 - Math.min(0.25, (TOUR * tour) / Math.max(0.1, loopAreaM2(c)));
    return plan.some((p) => partage(c, p).union >= seuil);
  };
  const tenues = vues.filter(tenue);
  // Un bout de pièce, revu entier dans un autre scan : c'est l'entier qui compte.
  return vues.filter((c) => !tenues.includes(c) && !(ditEntier && tenues.some((t) => partage(c, t).a >= 0.9))).length;
}

/**
 * LES COINS D'UN SCAN, REFERMÉS. Là où trois pièces se touchent, chaque cloison
 * se pose au milieu de ses deux faces, et le coin du séjour s'écartait de
 * quinze centimètres. Ses deux murs se prolongent jusqu'à se croiser.
 */
export function coinsTenus(murs: WallSeg[], scans: WallSeg[][]): WallSeg[] {
  const out = murs.map((w) => ({ ...w, a: { ...w.a }, b: { ...w.b } }));
  let touche = false;
  /** Le mur du plan qui porte celui-ci, et son bout de ce côté. */
  const porteur = (v: WallSeg, q: Pt) => {
    const u = unite(v);
    let mieux: { w: WallSeg; bout: 'a' | 'b'; d: number } | null = null;
    for (const w of out) {
      if (w.type !== 'wall' || segLength(w) < 0.3 || Math.abs(croix(u, unite(w))) > 0.14) continue;
      if (Math.abs(croix({ x: q.x - w.a.x, z: q.z - w.a.z }, unite(w))) > COIN) continue;
      for (const bout of ['a', 'b'] as const) {
        const d = loin(w[bout], q);
        if (d < COIN && (!mieux || d < mieux.d)) mieux = { w, bout, d };
      }
    }
    return mieux;
  };
  for (const scan of scans) {
    const siens = scan.filter((w) => w.type === 'wall' && segLength(w) > 0.3);
    siens.forEach((v, i) => siens.slice(i + 1).forEach((w) => {
      if (Math.abs(croix(unite(v), unite(w))) < 0.7) return;
      for (const p of [v.a, v.b]) {
        for (const q of [w.a, w.b]) {
          if (loin(p, q) > 0.2) continue;
          const [x, y] = [porteur(v, p), porteur(w, q)];
          if (!x || !y || x.w === y.w || loin(x.w[x.bout], y.w[y.bout]) < 0.02) continue;
          const [ux, uy] = [unite(x.w), unite(y.w)];
          const k = croix({ x: y.w.a.x - x.w.a.x, z: y.w.a.z - x.w.a.z }, uy) / croix(ux, uy);
          const c = { x: x.w.a.x + ux.x * k, z: x.w.a.z + ux.z * k };
          if (!Number.isFinite(k) || loin(c, x.w[x.bout]) > COIN || loin(c, y.w[y.bout]) > COIN) continue;
          for (const { w: m, bout } of [x, y]) {
            const autre = m[bout === 'a' ? 'b' : 'a'];
            // On prolonge, on ne raccourcit jamais : un autre mur peut tenir à ce bout.
            if (loin(c, autre) > segLength(m) + 0.005) {
              m[bout] = { ...c };
              touche = true;
            }
          }
        }
      }
    }));
  }
  return touche ? sansEclats(mergeColinear(splitAtJunctions(out)), []).walls : murs;
}

const murs = (r: ScanResult, ids?: Set<string>) => (r.surfaces ?? []).filter((s) => !ids || ids.has(s.id)).map((s) => toSegment(s));
/** Ce que chaque scan a vu, là où `r` l'a posé. */
const scansDe = (r: ScanResult) => (r.lots ?? []).map((l) => murs(r, new Set(l)));

export interface Reunion {
  /** Le relevé à réunir au plan ; quand `aCote`, le seul dernier scan. */
  r: ScanResult;
  aCote: boolean;
  /** Ce qu'il faut encore aux murs, une fois soudés. */
  coins: (w: WallSeg[]) => WallSeg[];
  /** Pour le diagnostic ; absent quand il n'y avait rien à réunir. */
  dit?: DitDeLaReunion;
}

/** Pourquoi une façon de réunir n'a pas été retenue. */
export type Refus = 'porteSeule' | 'apresRefus' | 'doute' | 'piecePerdue' | 'nomsPerdus';
/** CE QUE CHAQUE RÈGLE A DÉCIDÉ DU DERNIER SCAN, pour le diagnostic : des nombres, jamais une place. */
export interface DitDeLaReunion {
  /** Le rang de ce scan dans le logement, et combien d'avant attendent à côté. */
  scan: number;
  attendent: number;
  /** L'origine a peut-être glissé, dans ce scan ou dans un autre, refusé depuis. */
  doute?: 'ici' | 'avant';
  refus: Refus[];
  /** Remise en place, laissée où l'iPhone l'avait mise, ou un coin refermé. */
  choix?: 'remise' | 'telle' | 'coins';
  vu?: VuDuPassage;
  /** Ce que `franchie`, éteinte, aurait fait de cette pièce refusée. */
  franchie?: 'reunie' | 'aCote';
  /** Les murs et les baies que l'iPhone a rebaptisés ; `perdues` : une baie n'a pas retrouvé la sienne. */
  rebaptises: { murs: number; baies: number; perdues: boolean };
  ecarts?: EcartsDuRaccord;
}

/** Ce que les scans d'avant ont appris. Un scan se reconnaît au premier nom de son lot. */
export interface Memoire extends MeublesConnus {
  /** Refusés, ils sont à côté du plan ou ailleurs : ils ne se réunissent plus, et ne gênent plus les suivants. */
  ecartes?: readonly string[];
  /** L'un d'eux l'a été sous le doute : l'origine a peut-être sauté, et les suivants sont décalés avec lui. */
  doute?: boolean;
  /** Où en était le chemin de la caméra au scan d'avant. */
  trajet?: number;
}

/** Les pièces fermées de chaque scan. */
const toursDesLots = (r: ScanResult): Pt[][][] => (r.lots ?? []).map((l, i) => contours(soudes(r.scans?.[i]?.map((s) => toSegment(s)) ?? murs(r, new Set(l)))));

/** Le relevé sans ces scans-là, ni ce qu'ils ont vu. */
function sansLesLots(r: ScanResult, ecartes: ReadonlySet<number>, su: MeublesConnus = {}): ScanResult {
  if (ecartes.size === 0) return r;
  const garder = <T>(l: T[] | undefined) => l?.filter((_, i) => !ecartes.has(i));
  const partis = new Set((r.lots ?? []).filter((_, i) => ecartes.has(i)).flat());
  const reste = <T extends { id: string }>(l: T[] | undefined) => l?.filter((x) => !partis.has(x.id));
  const refuses = meublesRefuses(r, (i) => ecartes.has(i), toursDesLots(r), su);
  return {
    ...r, lots: garder(r.lots), surfaces: reste(r.surfaces), objects: (r.objects ?? []).filter((o) => !refuses.has(o)),
    ...(r.scans ? { scans: garder(r.scans) } : {}), ...(r.sols ? { sols: reste(r.sols) } : {}),
    ...(r.photosMurs ? { photosMurs: r.photosMurs.filter((p) => !partis.has(p.wallId)) } : {}),
  };
}

const telsQuels = (w: WallSeg[]) => w;

/** Le dernier scan, seul : il se pose à côté. */
export function dernierScan(r: ScanResult, su: MeublesConnus = {}): ScanResult {
  const lots = r.lots ?? [];
  if (lots.length < 2) return r;
  const sien = new Set(lots[lots.length - 1]);
  const tous = new Set(lots.flat());
  const surfaces = r.scans?.[lots.length - 1] ?? (r.surfaces ?? []).filter((x) => sien.has(x.id));
  // L'iPhone a rebaptisé ses murs : mieux vaut tout poser que rien.
  if (!surfaces.some((s) => s.type === 'wall')) return r;
  const tour = contours(soudes(surfaces.map((s) => toSegment(s))));
  // Rebaptisé lui aussi, le meuble se reconnaît à sa place (voir `meublesDesScans`).
  const dedans = (x: { transform?: number[] }) => !!x.transform && tour.some((c) => pointInPolygon({ x: x.transform![12], z: x.transform![14] }, c));
  const garder = <T extends { id: string; transform?: number[] }>(l: T[] | undefined) => l?.filter((x) => sien.has(x.id) || (!tous.has(x.id) && dedans(x)));
  return {
    ...r, passages: 1, lots: undefined, scans: undefined, surfaces, objects: meublesDuDernier(r, tour, toursDesLots(r).slice(0, -1).flat(), su),
    ...(r.sols ? { sols: garder(r.sols) } : {}),
  } as ScanResult;
}

/** La première façon de réunir qui ne perd aucune pièce. Un relevé sans ses scans passe tel quel. */
export function reunionSure(livre: ScanResult, su: Memoire = {}): Reunion {
  const tel: Reunion = { r: livre, aCote: false, coins: telsQuels };
  if ((livre.lots?.length ?? 0) < 2 || livre.rooms?.length || (livre.surfaces ?? []).some((s) => !s.transform)) return tel;
  /*
    RÉUNIS PAR L'IPHONE, UN MUR A DISPARU : la cloison vue des deux côtés n'en
    fait plus qu'une. Son épaisseur est perdue, la petite pièce la prend, ou
    reste ouverte. On repart de ses scans tels qu'il les a vus, même s'il a
    rebaptisé ses murs, dès que les reliefs y retrouvent leurs baies.
  */
  const vus = livre.scans?.length === livre.lots?.length ? livre.scans : undefined;
  const { r: bruts, tout } = vus ? auxNomsDesScans(livre, vus) : { r: livre, tout: true };
  const noms = new Set(livre.lots!.flat());
  const siens = (livre.surfaces ?? []).filter((s) => s.type === 'wall');
  const connus = siens.filter((s) => noms.has(s.id)).length >= 0.9 * siens.length;
  const ecartes = new Set(livre.lots!.flatMap((x, i) => (su.ecartes?.includes(x[0]) ? [i] : [])));
  // Un scan écarté, que l'iPhone a fondu avec les autres sans qu'on sache lesquels : on ne démêle pas.
  const dit: DitDeLaReunion = {
    scan: livre.lots!.length, attendent: ecartes.size, refus: [],
    rebaptises: {
      murs: siens.filter((s) => !noms.has(s.id)).length, perdues: !tout,
      baies: (livre.surfaces ?? []).filter((s) => s.type !== 'wall' && !noms.has(s.id)).length,
    },
  };
  const refuser = (pourquoi: Refus) => { if (!dit.refus.includes(pourquoi)) dit.refus.push(pourquoi); };
  if (ecartes.size > 0 && !vus && !connus) {
    refuser('nomsPerdus');
    return { r: dernierScan(livre, su), aCote: true, coins: telsQuels, dit };
  }
  const chemin = trajetDe({ trajet: su.trajet === undefined ? [] : livre.trajet?.slice(su.trajet) });
  const telles = new Set<ScanResult>();
  /** Ce que `franchie` aurait laissé passer : on ne le juge que pour le diagnostic. */
  const franchis: ScanResult[] = [];
  /*
    CE QUE SES SCANS REFUSENT, SA RÉUNION NE LE SAUVE PAS. Rebaptisés ou fondus,
    les murs du plan de l'iPhone ne disent plus de quel scan ils sont : il
    passait sans contrôle là où les scans venaient d'être refusés.
  */
  const scans = sansLesLots(bruts, ecartes, su);
  const lus = recaler(scans, chemin);
  const essais = (ecartes.size > 0 || livre === bruts ? [scans] : connus || tout ? [scans, livre] : [livre, scans]).flatMap((x) => {
    const { r, incertain, ajuste, vu } = x === scans ? lus : recaler(x, chemin);
    dit.vu ??= lus.vu ?? vu;
    // Une porte, seule, à plus de dix centimètres : la même après une dérive, ou le placard d'à côté ? À côté.
    if (incertain || lus.incertain) {
      refuser('porteSeule');
      if (incertain && vu?.franchie) franchis.push(r, x);
      return [];
    }
    // Un scan d'avant n'a pas trouvé sa place : l'iPhone dérive, et il faut davantage pour le croire.
    if (ecartes.size > 0 && !ajuste && !placeProuvee(r)) {
      refuser('apresRefus');
      return [];
    }
    telles.add(x);
    return [r, x];
  }).filter((r, i, l) => l.indexOf(r) === i);
  /*
    L'ORIGINE A PEUT-ÊTRE GLISSÉ (voir `SuiteDuMonde`) : dix à vingt-cinq
    centimètres qu'aucune image n'explique. Rien ne les distingue d'une épaisseur
    de cloison : sans deux preuves qui se croisent, la pièce se pose à côté. Et
    les suivantes de même, tant que celle qui a sauté n'a pas trouvé sa place.
  */
  const sonDoute = !!livre.mesures?.reprises?.raccord?.origine?.doute;
  const doute = su.doute || sonDoute;
  if (doute) dit.doute = sonDoute ? 'ici' : 'avant';
  const prouves = !doute || !vus || [lus.r, scans].some(placeProuvee);
  const premiere = (parmi: ScanResult[], refus: (p: Refus) => void): Omit<Reunion, 'dit'> | null => {
    for (const r of parmi) {
      if (doute && !(prouves && placeProuvee(r))) {
        refus('doute');
        continue;
      }
      const siensVus = vus && r.scans ? vus.map((s) => s.map((x) => toSegment(x))) : scansDe(r);
      const vues = siensVus.flatMap((s) => contours(soudes(s)));
      const fondu = soudes(murs(r));
      if (perdues(vues, contours(fondu)) === 0) return { ...tel, r };
      const walls = coinsTenus(fondu.walls, siensVus);
      if (walls !== fondu.walls && perdues(vues, contours({ ...fondu, walls })) === 0) {
        return { ...tel, r, coins: (w) => coinsTenus(w, siensVus) };
      }
      refus('piecePerdue');
    }
    return null;
  };
  const choisie = premiere(essais, refuser);
  const pourLeDiagnostic = () => {
    if (choisie) dit.choix = choisie.coins !== telsQuels ? 'coins' : telles.has(choisie.r) ? 'telle' : 'remise';
    else if (franchis.length > 0) dit.franchie = premiere(franchis, () => undefined) ? 'reunie' : 'aCote';
    dit.ecarts = ecartsDuRaccord(choisie?.r ?? scans) ?? undefined;
  };
  try {
    pourLeDiagnostic();
  } catch {
    // Le diagnostic ne décide de rien : il manque, la pièce se pose quand même.
  }
  return { ...(choisie ?? { r: dernierScan(livre, su), aCote: true, coins: telsQuels }), dit };
}
