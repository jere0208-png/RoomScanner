/**
 * LE HAUT D'UN MUR QUE ROOMPLAN ARRÊTE TROP BAS.
 *
 * Relevé du patron, le 31/12/2026 : un coffre en placo court sur tout le mur de
 * sa fenêtre. RoomPlan a arrêté le mur DESSOUS, et la 3D « laisse juste un vide
 * au lieu de compléter avec un coffre ». Le lecteur des baies cherche une boîte
 * de la largeur de la fenêtre ; celui des caissons attend un maillage que son
 * iPhone ne rend pas toujours : personne ne le posait.
 *
 * DEUX CHOSES, À NE PAS MÊLER :
 *   — le mur, derrière, va au plafond, coffre ou pas : il MONTE toujours
 *     (`mursAuPlafond`). Il ne reste donc jamais de vide sous un plafond plat ;
 *   — le volume ne se pose que MESURÉ : une face plane sous le plafond ET son
 *     dessous (`lireLeDessus`). Sans quoi rien n'est posé : une avancée devinée
 *     passerait pour une cote.
 *
 * Un tissu n'a pas de dessous ; une cantonnière est creuse ; un placard descend ;
 * un climatiseur ne touche pas le plafond ; un rampant monte peu à peu.
 */
import type { DessusDeMur, HautDeMur, ScanResult, VolumeReleve } from 'react-native-room-scan';
import { creux, lireLaBoite, type Ouverture } from './coffreDuMur';
import { COFFRES_LUS } from './coffreLidar';
import type { Pt, WallSeg } from './floorplan';
import { faceVue } from './murEtMeuble';

/** `quoi` : où regarde la surface — 0 la pièce, 1 l'autre côté, 2 le long du mur, 3 couchée. */
export interface PointDuHaut { u: number; v: number; w: number; quoi: number; moyen: boolean; loin?: boolean }

export function deplierLeHaut(base64: string): PointDuHaut[] {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const rang = new Uint8Array(128).fill(64);
  for (let i = 0; i < 64; i++) rang[A.charCodeAt(i)] = i;
  const out: PointDuHaut[] = [];
  // Six octets par point : huit lettres, jamais de reste.
  for (let i = 0; i + 7 < base64.length; i += 8) {
    const q = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => rang[base64.charCodeAt(i + k) & 127]);
    if (q.includes(64)) break;
    const o = [q[0] * 4 + (q[1] >> 4), (q[1] & 15) * 16 + (q[2] >> 2), (q[2] & 3) * 64 + q[3], q[4] * 4 + (q[5] >> 4), (q[5] & 15) * 16 + (q[6] >> 2), (q[6] & 3) * 64 + q[7]];
    const w = o[4] + o[5] * 256;
    out.push({ u: (o[0] + o[1] * 256) / 1000, v: (o[2] + o[3] * 256) / 1000 - 1, w: (w & 4095) / 1000 - 0.5, quoi: (w >> 12) & 3, moyen: ((w >> 14) & 1) === 1, loin: w >> 15 === 1 });
  }
  return out;
}

/** Ce qu'on accepte de poser (m) ; sous `avanceSure`, le bord d'un bandeau rend les mêmes points qu'un vrai dessous. Son dessous est au haut du mur de RoomPlan, qui s'y est arrêté. */
export const RETOMBEE = { avanceMin: 0.06, avanceSure: 0.11, avanceMax: 0.65, hautMin: 0.09, hautMax: 0.62, longMin: 0.75, ecartDuBas: 0.1, dansLaFace: 0.17 };
/** RoomPlan a pu, à l'inverse, monter le mur jusqu'au plafond sans voir ce qui en descend. */
const AU_PLAFOND = 0.08;
/** Un climatiseur ne dépasse pas un mètre : un volume qui ne va pas d'un angle à l'autre doit être plus long que lui. */
const SEUL_MIN = 1.1;
/** Un mur se monte de six centimètres à soixante-cinq : au-delà, c'est un mur bas ou une double hauteur. */
const MONTE = { min: 0.06, max: 0.65 };
/**
 * Ce que le dessous rend de points auprès de sa face, à surface égale, et combien il
 * en faut. Au banc les vrais font 3,9 et 97 au moins ; les bords de cantonnière, 2 et
 * 45 au milieu du tas. `deBout` : d'un angle à l'autre, des rideaux en cachent plus.
 */
const PLEIN = { part: 3.8, deBout: 3.6, points: 60 };
/**
 * TROP FLOU POUR LE DIRE. L'iPhone relie le bas d'une cantonnière au mur derrière
 * elle ; à fort flou cette fausse surface est aussi pleine et aussi de niveau qu'un
 * vrai dessous, mais elle bouge d'un regard à l'autre. Au banc un vrai dessous tremble
 * de 1 à 2 mm, celui-là de 5 mm au moins. Une cantonnière avance de 25 cm au plus :
 * au-delà, rien n'est à craindre.
 *
 * Quand c'est l'iPhone qui a glissé d'un passage à l'autre, tout tremble, le plafond
 * avec. Ce que le dessous tremble DE PLUS que lui (`deTrop`) revient alors à la
 * chose ; sauf très mince, où les deux se ressemblent encore.
 */
const FLOU = { avance: 0.26, tremble: 0.0035, deTrop: 0.0022, mince: 0.16 };
/** De combien des points couchés s'écartent de leur hauteur commune, en moyenne (m). */
function tremblement(ps: readonly PointDuHaut[]): number {
  const m = mediane(ps.map((p) => p.v));
  return ps.reduce((s, p) => s + Math.abs(p.v - m), 0) / ps.length;
}
/** La pente au-delà de laquelle une surface couchée est un rampant ; les plus doux font 25°. */
const PENTE = 0.3;
/** Le plafond de nos scènes calmes s'étale de moins que ça autour de sa hauteur, en moyenne (m) ; au-delà de `ETALE_MAX`, on n'en sait rien. */
const ETALE_CALME = 0.008;
const ETALE_MAX = 0.07;
/** Sur un relevé qui s'étale : ce que l'iPhone devine sous une cantonnière remonte vers le mur (`niveau`), et en rend trois fois moins (`plein`). Au banc, aucun n'a plus de 3,4 points par tranche de dix centimètres ; la moitié des coffres en ont onze. */
const BROUILLE = { plein: 3.3, parColonne: 4.5, niveau: 0.11, milieu: 0.66, plis: 0.045 };
/**
 * QUAND L'IPHONE BAVE, et plus encore quand le suivi a glissé, le bas d'une cantonnière fait un
 * dessous de coffre presque parfait. Trois jeux de preuves de plus ont été essayés
 * ici : chaque tirage neuf y a retrouvé des bandeaux. Le coffre ne se pose donc que
 * si la bave est MESURÉE, et faible (`bave`, en pixels), ou plus avancé qu'aucune
 * cantonnière : 26 cm, et les 6 dont on se trompe au pire (`avance`). À 1,2 pixel
 * de vrai flou, 6 pièges sur 1 456 passeraient déjà, et la mesure lit un peu court.
 */
const NET = { bave: 1.1, avance: 0.32 };
/** La hauteur en fonction de l'avancée, au plus juste. */
function droiteDe(ps: readonly PointDuHaut[]): { pente: number } {
  const [mw, mv] = [ps.reduce((s, p) => s + p.w, 0) / ps.length, ps.reduce((s, p) => s + p.v, 0) / ps.length];
  const [a, b] = ps.reduce(([x, y], p) => [x + (p.w - mw) * (p.v - mv), y + (p.w - mw) ** 2], [0, 1e-9]);
  return { pente: a / b };
}
const COL = 0.1;

const mediane = (xs: number[]) => {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/** Là où les valeurs s'entassent, à `large` près de part et d'autre : le milieu du tas, et combien. */
function tas(xs: number[], large: number): { x: number; n: number } {
  const s = [...xs].sort((a, b) => a - b);
  let [de, n, x] = [0, 0, NaN];
  for (let i = 0; i < s.length; i++) {
    while (s[i] - s[de] > 2 * large) de++;
    if (i - de + 1 > n) { n = i - de + 1; x = s[(i + de) >> 1]; }
  }
  return { x, n };
}

/** La hauteur de ce qui est couché, par tranche de dix centimètres depuis le mur, jusqu'à 1,15 m ; rien où l'on a trop peu vu. */
function profilDuHaut(couches: readonly PointDuHaut[]): (number | undefined)[] {
  const par: number[][] = Array.from({ length: 11 }, () => []);
  for (const p of couches) if (p.v > -0.35 && p.w >= 0.05) par[Math.floor((p.w - 0.05) * 10)]?.push(p.v);
  return par.map((vs) => (vs.length >= 6 ? mediane(vs) : undefined));
}
/**
 * UN SEUL PLAN QUI MONTE, du mur jusqu'à un mètre : un rampant, si doux soit-il.
 * Tranche par tranche, ses hauteurs suivent une droite. Un coffre fait une marche,
 * un plafond plat n'a pas de pente, glissé ou non. Au banc, rien d'autre ne fait
 * à la fois cette pente et un si petit reste.
 */
const RAMPANT = { pente: 0.13, reste: 0.03, tranches: 6 };
function droiteDuProfil(profil: readonly (number | undefined)[]): { pente: number; auMur: number } | null {
  const vus = profil.flatMap((v, k) => (v === undefined ? [] : [{ v, w: 0.1 + k / 10 }]));
  if (vus.length < RAMPANT.tranches) return null;
  const [mw, mv] = [vus.reduce((s, p) => s + p.w, 0) / vus.length, vus.reduce((s, p) => s + p.v, 0) / vus.length];
  const pente = vus.reduce((s, p) => s + (p.w - mw) * (p.v - mv), 0) / vus.reduce((s, p) => s + (p.w - mw) ** 2, 1e-9);
  return vus.every((p) => Math.abs(p.v - mv - pente * (p.w - mw)) < RAMPANT.reste) ? { pente, auMur: mv - pente * mw } : null;
}
const unSeulRampant = (profil: readonly (number | undefined)[]) => (droiteDuProfil(profil)?.pente ?? 0) > RAMPANT.pente;

/**
 * Le vide au-dessus d'un mur se juge là où l'on a vu le plafond devant lui : sur tant de
 * tranches, et cette part d'entre elles (m, puis parts). `touche` : ce qui monte à moins
 * de ça du plafond le touche. `epais` : au-delà, devant ou derrière, ce n'est plus le
 * mur ; `derriere` : un plafond vu là passe par-dessus lui, sur `auDela` de sa longueur.
 * `peu` : sous cette part, rien ne monte. `trop` : trop peu de vide pour qu'on l'ait voulu.
 * `bout` : ce qu'on ôte à chaque bout. `etage`, `sous`, `seul` : le mur lui-même, vu à
 * chaque étage et jusque sous le plafond, sur cette part de sa longueur.
 */
const REMPLI = { depuis: 0.1, tranches: 5, vues: 0.25, part: 0.5, devant: 0.9, touche: 0.09, epais: 0.12, derriere: 0.08, auDela: 0.12, peu: 0.3, trop: 0.2, bout: 0.12, etage: 0.07, sous: 0.06, seul: 0.1 };
/** Une cloison voulue basse s'arrête entre 1,90 et 2,15 m ; au-delà, c'est un mur que RoomPlan a coupé (m). */
const CLOISON_MAX = 2.25;
/** Rien ne finit dans le vide plus haut que ça : ni paroi de douche, ni claustra, ni cloison sous une mezzanine (m). */
const PAROI_MAX = 2.3;
/** À moins de ça, le plafond lu est au haut même du mur : un faux plafond, ou le dessous d'un coffre (m). */
const ARASE = 0.05;
/** Une pente qui compte pour la hauteur d'un mur. */
const PENTE_DOUCE = 0.03;
/**
 * DE COMBIEN CE MUR MONTE. Voir un plafond ne suffit pas : une cloison de dressing,
 * une tête de lit, un claustra s'arrêtent exprès à deux mètres, sous ce même plafond.
 * Il faut QUELQUE CHOSE DEBOUT dans l'intervalle, le mur lui-même ou ce qui le cache
 * (la face d'un coffre, des rideaux), là où le plafond se voit juste devant.
 *
 * ET QUELQUE CHOSE QUI MONTE JUSQU'AU BOUT. Une armoire adossée à la cloison, des
 * plantes posées dessus la dépassent sans toucher le plafond : `doute`, et c'est la
 * place du mur dans la pièce qui tranche (`mursAuPlafond`). Ce qui regarde VERS le mur
 * est le mur d'en face, d'un passage étroit : il ne compte pas. Si le plafond continue
 * DERRIÈRE le mur, c'est ouvert, même à peine regardé ; sauf si le mur LUI-MÊME se suit
 * jusqu'en haut : un refend, filmé de ses deux côtés.
 *
 * `0` : on a regardé, c'est ouvert. `undefined` : pas assez vu pour le dire.
 * La hauteur est celle du plafond AU MUR : sous une pente douce, elle est plus basse
 * qu'au milieu de la pièce.
 */
export function monteeDuMur(points: readonly PointDuHaut[], longueur: number, plafond?: number): { monte?: number; doute?: true } {
  const couches = points.filter((p) => p.quoi === 3);
  const droite = droiteDuProfil(profilDuHaut(couches));
  const H = droite && droite.pente > PENTE_DOUCE ? droite.auMur : plafond;
  // À ses bouts, ce qui est debout est le mur d'à côté.
  const milieu = longueur < 0.8 ? points : points.filter((p) => p.u > REMPLI.bout && p.u < longueur - REMPLI.bout);
  const peuVu = () => (sArreteNet(milieu) ? { doute: true as const } : {});
  if (H === undefined) return peuVu();
  // Le dessous d'un coffre, sans doute : on n'a rien vu du vrai plafond.
  if (H === plafond && Math.abs(H) < ARASE && !profond(couches.filter((p) => Math.abs(p.v - H) < ARASE), longueur)) return {};
  if (H < REMPLI.depuis) return { monte: Math.max(0, H) };
  // Trop loin pour un mur que RoomPlan aurait mal coupé : c'est un mur bas.
  if (H > MONTE.max) return { monte: 0 };
  const cols = Math.max(1, Math.round(longueur / COL));
  const [entier, sansBouts] = [tranches(points, cols, H), tranches(milieu, cols, H)];
  const { vues, derriere, plein, touche, leMur } = sansBouts;
  // Une armoire est devant, un pot s'arrête avant : le mur, lui, se suit de la coupe au plafond.
  if (leMur >= Math.max(REMPLI.tranches, cols * REMPLI.seul)) return { monte: H };
  const regardees = new Set([...derriere, ...vues]);
  if (derriere.size >= Math.max(REMPLI.tranches - 2, cols * REMPLI.auDela) && part(touche, regardees) < REMPLI.part) return { monte: 0 };
  if (entier.vues.size < Math.max(REMPLI.tranches, cols * REMPLI.vues)) return regardees.size >= 2 && part(touche, regardees) < REMPLI.peu ? { doute: true } : peuVu();
  // Personne n'arrête une cloison à quinze centimètres d'un plafond plat : on a mal vu.
  if (part(entier.plein, entier.vues) < REMPLI.part) return H < REMPLI.trop && plat(couches, H) ? { doute: true } : { monte: 0 };
  return part(plein, vues) < REMPLI.part || part(touche, vues) < REMPLI.part ? { monte: H, doute: true } : { monte: H };
}
const part = (oui: (c: number) => boolean, de: ReadonlySet<number>) => (de.size === 0 ? 0 : [...de].filter(oui).length / de.size);
/** Par tranche de dix centimètres, sous un plafond à `H` : où on l'a vu, devant le mur et `derriere` lui ; ce qui est debout (`plein`), et ce qui monte jusqu'à lui (`touche`). */
function tranches(points: readonly PointDuHaut[], cols: number, H: number) {
  const [vues, derriere, debout] = [new Set<number>(), new Set<number>(), new Map<number, number>()];
  const [auRas, auMur, enAvant] = [new Map<number, number>(), new Map<number, number>(), new Map<number, number[]>()];
  const etages = new Map<number, Set<number>>();
  const combien = 1 + Math.max(0, Math.floor((H - REMPLI.sous - 0.04) / REMPLI.etage));
  for (const p of points) {
    const c = Math.min(cols - 1, Math.max(0, Math.floor(p.u / COL)));
    if (p.quoi === 3) {
      if (p.v < H - 0.06) continue;
      if (p.w < -REMPLI.derriere) derriere.add(c);
      if (p.w <= 0.02 || p.w >= REMPLI.devant) continue;
      vues.add(c);
      auRas.set(c, Math.min(auRas.get(c) ?? 9, p.w));
    } else if (p.w > -REMPLI.epais && p.w < (p.quoi === 1 ? REMPLI.epais : REMPLI.devant) && p.v > 0.04 && p.v < H - 0.01) {
      if (p.w < REMPLI.epais) etages.set(c, (etages.get(c) ?? new Set()).add(p.v > H - REMPLI.sous ? 0 : Math.min(combien - 1, 1 + Math.floor((H - REMPLI.sous - p.v) / REMPLI.etage))));
      if (p.v >= H - 0.03) continue;
      debout.set(c, (debout.get(c) ?? 0) + 1);
      if (p.v < H - REMPLI.touche) continue;
      if (p.w < REMPLI.epais) auMur.set(c, (auMur.get(c) ?? 0) + 1);
      else enAvant.set(c, [...(enAvant.get(c) ?? []), p.w]);
    }
  }
  // Un plafond vu ENTRE le mur et une face : elle n'y touche pas, on regarde par-dessus.
  const touche = (c: number) => (auMur.get(c) ?? 0) >= 2 || ((enAvant.get(c)?.length ?? 0) >= 2 && !((auRas.get(c) ?? 9) < mediane(enAvant.get(c)!) - 0.08));
  const leMur = [...etages.values()].filter((e) => e.size === combien).length;
  return { vues, derriere, touche, leMur, plein: (c: number) => (debout.get(c) ?? 0) >= 2 };
}
/** Le plafond est à la même hauteur au ras du mur : ce n'est pas le pied d'une pente. */
function plat(couches: readonly PointDuHaut[], H: number): boolean {
  const auRas = couches.filter((p) => p.w > 0.02 && p.w < 0.4 && p.v > 0.02).map((p) => p.v);
  return auRas.length >= 6 && Math.abs(mediane(auRas) - H) < 0.025;
}
/**
 * ON A VU LE MUR JUSQU'À SON BORD, ET RIEN DE PLUS. Un mur que RoomPlan coupe continue
 * au-dessus de la coupe, lui ou ce qui le cache ; une cloison, non.
 */
function sArreteNet(points: readonly PointDuHaut[]): boolean {
  let [dessous, dessus] = [0, 0];
  for (const p of points) {
    if (p.quoi === 3 || p.w < -REMPLI.epais || p.w > REMPLI.devant || (p.quoi === 1 && p.w > REMPLI.epais)) continue;
    if (p.v > -0.16 && p.v < -0.04 && p.w < REMPLI.epais) dessous++;
    else if (p.v > 0.04 && p.v < 0.16) dessus++;
  }
  return dessous >= 30 && dessus < dessous * 0.12;
}
/**
 * LE HAUT À PEINE REGARDÉ. Trop peu de plafond pour le lire au loin, mais ce qu'on en a
 * s'entasse à une seule hauteur, et quelque chose monte jusqu'à lui : le mur y va. Ou
 * rien ne monte : `doute`. Jamais un mur « ouvert » sur si peu.
 */
function peuRegarde(points: readonly PointDuHaut[], longueur: number): Pick<HautDeMur, 'monte' | 'doute' | 'suit' | 'plafond'> {
  const couches = points.filter((p) => p.quoi === 3 && p.v > REMPLI.depuis && p.w > 0.02).map((p) => p.v);
  const haut = tas(couches, 0.03);
  const { monte, doute } = monteeDuMur(points, longueur, haut.n < 6 || haut.n < couches.length * 0.7 ? undefined : haut.x);
  if (!doute && monte) return { monte };
  const auRas = points.filter((p) => p.quoi === 3 && p.w > 0.02 && Math.abs(p.v) < ARASE - 0.01);
  const arase = auRas.length >= 40 && auRas.length > points.filter((p) => p.quoi === 3).length * 0.4 && profond(auRas, longueur);
  return { ...(doute || monte === 0 ? { doute: true } : seSuit(points, longueur) ? { suit: true } : {}), ...(arase ? { plafond: mediane(auRas.map((p) => p.v)) } : {}) };
}
/**
 * FAUX PLAFOND, OU DESSOUS D'UN COFFRE ? Les deux se lisent au haut même du mur, parce que
 * RoomPlan s'y est arrêté. Un coffre ne va pas à soixante centimètres du mur ; un plafond,
 * si, et tout du long. Près des bouts, ce qu'on voit au loin est le coffre du mur d'à côté.
 */
function profond(auRas: readonly PointDuHaut[], longueur: number): boolean {
  return new Set(auRas.filter((p) => p.w > 0.6 && p.u > Math.min(0.4, longueur * 0.25) && p.u < longueur - Math.min(0.4, longueur * 0.25)).map((p) => Math.floor(p.u / COL))).size >= 2;
}
/**
 * LE MUR CONTINUE AU-DESSUS DE LA COUPE, dans son propre plan, sur quinze centimètres au moins
 * et le tiers de ce qu'on en a vu. On n'a pas vu jusqu'où ; mais ce n'est pas le bord d'une
 * cloison. Une armoire est devant, des plantes débordent : elles ne sont pas dans ce plan.
 */
function seSuit(points: readonly PointDuHaut[], longueur: number): boolean {
  const debout = points.filter((p) => p.quoi < 2 && p.u > COL && p.u < longueur - COL && Math.abs(p.w) < 0.15);
  const par = new Map<number, PointDuHaut[]>();
  for (const p of debout) par.set(Math.floor(p.u / COL), [...(par.get(Math.floor(p.u / COL)) ?? []), p]);
  let [vues, suivies] = [0, 0];
  for (const ps of par.values()) {
    const sous = ps.filter((p) => p.v > -0.3 && p.v < -0.04).map((p) => p.w);
    if (sous.length < 4) continue;
    vues++;
    const plan = mediane(sous);
    const dedans = (v0: number, v1: number) => ps.some((p) => p.v > v0 && p.v <= v1 && Math.abs(p.w - plan) < 0.03);
    if (dedans(0.05, 0.1) && dedans(0.1, 0.15)) suivies++;
  }
  return suivies >= 3 && suivies >= vues * 0.3;
}
/**
 * LE PLAFOND DE CE MUR N'EST PAS TOUJOURS CELUI DU MILIEU DE LA PIÈCE. À plat dès le
 * mur, et plus haut que plus loin : un îlot descend au centre. Plus bas, mais sur
 * plus de large qu'aucun coffre : un faux plafond. Il n'y a là rien à poser.
 */
function plafondAuMur(profil: readonly (number | undefined)[]): number | undefined {
  const plat = (n: number) => {
    const vus = profil.slice(0, n).filter((v): v is number => v !== undefined);
    const m = mediane(vus);
    return vus.length === n && vus.every((v) => Math.abs(v - m) < 0.025) ? m : undefined;
  };
  const [bord, pres, large] = [plat(2), plat(4), plat(7)];
  const loin = profil.slice(7).filter((v): v is number => v !== undefined);
  if (loin.length === 0) return undefined;
  if (pres !== undefined && pres > Math.max(...loin) + 0.05) return pres;
  // Une gorge étroite : deux tranches seulement, alors un écart plus franc.
  if (bord !== undefined && bord > Math.max(...loin) + 0.08) return bord;
  return large !== undefined && large < Math.max(...loin) - 0.05 ? large : undefined;
}

/**
 * Un coffre au-dessus de rideaux passe parfois pour une pente. Mais sa face est
 * D'APLOMB : même avancée du haut du mur au plafond, quand un rampant recule en montant.
 */
function faceDAplomb(points: readonly PointDuHaut[], longueur: number, H: number): boolean {
  if (H < 0.15 || H > MONTE.max) return false;
  const cols = Math.max(1, Math.round(longueur / COL));
  const etages = Math.floor((H - 0.02) / 0.05);
  const vus = new Map<number, Set<number>>();
  for (const p of points) {
    if (p.quoi !== 0 || p.v < 0.02 || p.v >= 0.02 + etages * 0.05 || p.w < -0.05 || p.w > RETOMBEE.avanceMax) continue;
    const c = Math.min(cols - 1, Math.max(0, Math.floor(p.u / COL)));
    const k = Math.floor((p.w + 0.05) / 0.05);
    for (const q of [k, k + 1]) {
      const cle = c * 100 + q;
      (vus.get(cle) ?? vus.set(cle, new Set()).get(cle)!).add(Math.floor((p.v - 0.02) / 0.05));
    }
  }
  const debout = new Set<number>();
  for (const [cle, e] of vus) if (e.size >= etages * 0.7) debout.add(Math.floor(cle / 100));
  return debout.size >= cols * REMPLI.part;
}

/** `face` : une face plane dont on n'a pas vu le dessous (`sansDessous`). `auLoin` : le plafond loin d'un mur que l'on croit sous une pente. */
type Lu = Pick<HautDeMur, 'boite' | 'surBaie' | 'etat' | 'plafond' | 'monte' | 'descend' | 'doute' | 'suit' | 'coffre' | 'raison' | 'preuves'> & { face?: { de: number; a: number; avance: number }; auLoin?: number };

/**
 * CE QU'IL Y A AU-DESSUS DE CE MUR. `longueur` : celle du mur de RoomPlan ;
 * `bave` : ce que l'iPhone déborde au bord des choses, quand on a pu le mesurer.
 */
export function lireLeDessus(points: readonly PointDuHaut[], longueur: number, bave?: number, ouvertures: readonly Ouverture[] = []): Lu {
  const sous = plafondSousLeHaut(points, longueur);
  if (sous === undefined) {
    const lu = lireSousUnPlafond(points, longueur, bave, ouvertures);
    return lu.etat === 'pasVu' ? parLaBoite(points, longueur, ouvertures) ?? lu : lu;
  }
  // Le mur dépasse son plafond : tout se relit depuis le plafond, puis se redit depuis le mur.
  const lu = lireSousUnPlafond(points.map((p) => ({ ...p, v: p.v - sous })), longueur, bave, ouvertures.map((o) => ({ ...o, haut: o.haut === undefined ? undefined : o.haut - sous })));
  if (lu.etat === 'pente' || lu.etat === 'pasVu') return lireSousUnPlafond(points, longueur, bave, ouvertures);
  const plafond = (lu.plafond ?? 0) + sous;
  return { ...lu, monte: undefined, doute: undefined, suit: undefined, plafond, descend: -plafond, ...(lu.coffre ? { coffre: { ...lu.coffre, bas: lu.coffre.bas + sous } } : {}) };
}

/**
 * LE PLAFOND PASSE SOUS LE HAUT DU MUR. Relevé du patron, le 02/01/2027 : RoomPlan mène le
 * mur de la fenêtre bien au-dessus de tous les autres, et le plafond se voit à leur hauteur. Le
 * lecteur cherchait le plafond au-dessus du mur, ne trouvait rien, et se taisait (« pasVu »).
 *
 * Un mur ne traverse pas son plafond : il descend jusqu'à lui. Il faut pour ça que ce
 * plafond soit LE plafond : vu sur la longueur du mur, du mur jusqu'à un mètre de lui, et
 * RIEN au-dessus, ni couché ni debout. Un faux plafond partiel, une mezzanine, une poutre
 * laissent voir quelque chose plus haut.
 */
const SOUS = { depuis: 0.045, longueur: 0.55, auDessus: 0.07, debout: 0.06, points: 40 };
export function plafondSousLeHaut(points: readonly PointDuHaut[], longueur: number): number | undefined {
  const couches = points.filter((p) => p.quoi === 3 && p.w > 0.5);
  const haut = tas(couches.map((p) => p.v), 0.04);
  if (haut.n < SOUS.points || haut.x > -SOUS.depuis || haut.x < -MONTE.max) return undefined;
  const H = haut.x;
  const lui = couches.filter((p) => Math.abs(p.v - H) < 0.06);
  if (couches.filter((p) => p.v > H + 0.09).length > haut.n * SOUS.auDessus) return undefined;
  const cols = Math.max(1, Math.round(longueur / 0.2));
  if (new Set(lui.map((p) => Math.min(cols - 1, Math.floor((p.u / longueur) * cols)))).size < cols * SOUS.longueur) return undefined;
  if ([0.5, 0.7, 0.9].some((w) => lui.filter((p) => p.w > w && p.w <= w + 0.2).length < 5)) return undefined;
  const debout = (v0: number, v1: number) => points.filter((p) => p.quoi !== 3 && p.w > -0.15 && p.v > v0 && p.v < v1).length;
  // Autant de mur, au-dessus et au-dessous du plafond : au-dessus, il ne doit rien rester.
  return debout(H + 0.08, H + 0.38) > debout(H - 0.38, H - 0.08) * SOUS.debout ? undefined : H;
}

/** Le plafond par l'ancienne lecture, qui s'y entend ; le coffre par la boîte entière (`coffreDuMur`), et elle seule. */
function lireSousUnPlafond(points: readonly PointDuHaut[], longueur: number, bave: number | undefined, ouvertures: readonly Ouverture[]): Lu {
  const { coffre: avant, ...lu } = lireCommeAvant(points, longueur, bave);
  const H = lu.etat === 'pente' ? lu.auLoin : lu.plafond;
  if (H === undefined) return avant ? { ...lu, etat: 'pasVu' } : lu;
  const b = lireLaBoite(points, longueur, H, ouvertures);
  const boite = b ? { boite: resume(b) } : {};
  if (!b || b.refus) return avant ? { ...lu, etat: 'plafond', raison: 'meuble', ...boite } : { ...lu, ...boite };
  return { ...lu, doute: undefined, suit: undefined, face: undefined, raison: undefined, auLoin: undefined, etat: 'coffre', plafond: H, monte: Math.max(0, H), coffre: { de: b.de, a: b.a, avance: b.avance, bas: H + b.bas }, ...(b.surBaie ? { surBaie: true as const } : {}), ...boite };
}

/**
 * Trop peu de plafond pour le croire seul, mais un coffre entier monte jusqu'à lui et s'y
 * arrête : les deux se confirment. Rien de couché plus haut, toujours.
 */
function parLaBoite(points: readonly PointDuHaut[], longueur: number, ouvertures: readonly Ouverture[]): Lu | null {
  const couches = points.filter((p) => p.quoi === 3 && p.w > 0.4);
  const { x: H, n } = tas(couches.map((p) => p.v), 0.04);
  if (n < 25 || H < -MONTE.max || H > MONTE.max || couches.filter((p) => p.v > H + 0.09).length > n * SOUS.auDessus) return null;
  const b = lireLaBoite(points, longueur, H, ouvertures);
  if (!b || b.refus) return null;
  return { etat: 'coffre', plafond: H, ...(H < -SOUS.depuis ? { descend: -H } : { monte: Math.max(0, H) }), coffre: { de: b.de, a: b.a, avance: b.avance, bas: H + b.bas }, ...(b.surBaie ? { surBaie: true as const } : {}), boite: resume(b) };
}

const resume = (b: NonNullable<ReturnType<typeof lireLaBoite>>): NonNullable<HautDeMur['boite']> => {
  const d = (x: number) => (Number.isFinite(x) ? Math.round(x * 1000) / 1000 : 0);
  return { ...(b.refus ? { refus: b.refus } : {}), ...(b.surBaie ? { surBaie: true } : {}), de: d(b.de), a: d(b.a), avance: d(b.avance), bas: d(b.bas), plein: d(b.plein), dessous: b.dessous, creux: d(creux(b)), suite: d(b.suite), plis: d(b.plis) };
};

function lireCommeAvant(points: readonly PointDuHaut[], longueur: number, bave?: number): Lu {
  /*
    DE LOIN, ON NE JUGE PAS UN DESSOUS. Un pixel y couvre plus d'un centimètre et demi
    de mur, et l'on ne lève presque plus les yeux : sur la grille, les 35 pièges posés sur 15 316 avaient tous été
    vus de plus de 2,60 m, et aucun de plus près. Le plafond, lui, se lit de partout.
  */
  const pres = points.filter((p) => !p.loin);
  const lu = lireAvec(points, pres, longueur, bave);
  const l: Lu = lu.etat === 'pasVu' ? { ...lu, ...peuRegarde(points, longueur) }
    : lu.auLoin === undefined ? { ...lu, ...monteeDuMur(points, longueur, lu.plafond) }
      : faceDAplomb(points, longueur, lu.auLoin) ? { ...lu, monte: lu.auLoin } : lu;
  if (pres.length === points.length || l.etat !== 'plafond') return l;
  const { coffre, preuves } = lireAvec(points, points, longueur, bave);
  return coffre ? { ...l, raison: 'loin', preuves, face: { de: coffre.de, a: coffre.a, avance: coffre.avance } } : l;
}

/** `juges` : ceux des points sur qui l'on juge ce qui dépasse. */
function lireAvec(points: readonly PointDuHaut[], juges: readonly PointDuHaut[], longueur: number, bave?: number): Lu {
  const couches = points.filter((p) => p.quoi === 3);
  const profil = profilDuHaut(couches);
  if (unSeulRampant(profil)) return { etat: 'pente' };
  const auMur = plafondAuMur(profil);
  if (auMur !== undefined) return { etat: 'plafond', plafond: auMur };
  // Le plafond se lit loin du mur, au-delà de tout coffre : à plat, il s'entasse.
  const loin = couches.filter((p) => p.w > RETOMBEE.avanceMax + 0.05 && p.v > -0.12);
  if (loin.length < 25) return { etat: 'pasVu' };
  /*
    DE COMBIEN CE RELEVÉ S'ÉTALE. Le suivi glisse de quelques centimètres d'un passage
    à l'autre : au premier vrai relevé, le plafond et la face du coffre existaient en
    deux exemplaires, à cinq centimètres l'un de l'autre. Le plafond, plat, dit de
    combien ; tout ce qui suit s'y mesure. Un rampant, lui, ne s'étale pas : il monte.
  */
  const fuite = droiteDe(loin);
  if (Math.abs(fuite.pente) > PENTE) return { etat: 'pente' };
  const haut = tas(loin.map((p) => p.v), 0.03);
  const plafond = haut.n < loin.length * 0.7 ? mediane(loin.map((p) => p.v)) : haut.x;
  const etale = loin.reduce((t, p) => t + Math.abs(p.v - plafond), 0) / loin.length;
  if (etale > ETALE_MAX) return { etat: 'pasVu' };
  /** Ce qu'il dépasse du bruit de nos scènes : nul, rien ne change. */
  const jeu = Math.max(0, etale - ETALE_CALME);
  /*
    LE RAMPANT, le grand et le petit : sa surface couchée monte en s'éloignant du
    mur, sans marche. Un coffre n'a que deux étages, son dessous et le plafond.
  */
  const agite = etale > ETALE_CALME;
  // Là où ses points s'entassent, un dessous est à plat ; un rampant y monte encore.
  const penche = couches.filter((p) => p.w > 0.02 && p.w < 1 && p.v < plafond - 0.05 - 2 * jeu && p.v > plafond - RETOMBEE.hautMax);
  const milieu = mediane(penche.map((p) => p.v));
  const monte = droiteDe(penche.filter((p) => Math.abs(p.v - milieu) < 0.05 + 2 * jeu)).pente > 0.17;
  if (agite) {
    if (penche.length >= 120 && monte && droiteDe(penche).pente > 0.25) return { etat: 'pente', auLoin: plafond };
  } else {
    const marches: number[] = [];
    for (let w = 0.02; w < 0.7; w += 0.08) {
      const ici = couches.filter((p) => p.w >= w && p.w < w + 0.08 && p.v > -0.3).map((p) => p.v);
      if (ici.length >= 6) marches.push(mediane(ici));
    }
    const montees = marches.slice(1).filter((v, i) => v - marches[i] > 0.02 && v - marches[i] < 0.12 && v < plafond + 0.03);
    if (montees.length >= 2 && (monte || penche.length < 60)) return { etat: 'pente', auLoin: plafond };
  }
  let preuves: Lu['preuves'];
  const rien = (raison?: Lu['raison']): Lu => ({ etat: 'plafond', plafond, ...(raison ? { raison } : {}), ...(preuves ? { preuves } : {}) });
  /*
    LA FACE, juste sous le plafond : par tranche de dix centimètres le long du mur,
    ce que la surface avance. Le mur nu y est à zéro.
  */
  const cols = Math.max(1, Math.round(longueur / COL));
  const colDe = (u: number) => Math.min(cols - 1, Math.max(0, Math.floor(u / COL)));
  const faces = juges.filter((p) => p.quoi === 0 && p.v < plafond - 0.03 && p.v > plafond - RETOMBEE.hautMax);
  const bande = faces.filter((p) => p.v > plafond - (plafond > AU_PLAFOND ? Math.min(0.16, Math.max(0.1, plafond)) : 0.13));
  const parCol: number[][] = Array.from({ length: cols }, () => []);
  for (const p of bande) parCol[colDe(p.u)].push(p.w);
  const avancees = parCol.map((ws) => (ws.length >= 2 ? mediane(ws) : NaN));
  const devant = bande.filter((p) => p.w >= RETOMBEE.avanceMin - 0.01 && p.w <= RETOMBEE.avanceMax);
  if (devant.length < 12) return rien();
  const face = tas(devant.map((p) => p.w), 0.025 + jeu).x;
  const porte = avancees.map((w) => Math.abs(w - face) < 0.05 + jeu);
  const vide = avancees.map((w) => Number.isNaN(w));
  // La plus longue suite de tranches qui portent la face ; une tranche sans point ne la coupe pas.
  let [de, a] = [0, -1];
  for (let i = 0; i < cols; i++) {
    if (!porte[i]) continue;
    let [j, fin] = [i, i];
    while (j + 1 < cols && (porte[j + 1] || vide[j + 1] || (j + 2 < cols && porte[j + 2]))) { j++; if (porte[j]) fin = j; }
    if (fin - i > a - de) [de, a] = [i, fin];
    i = j;
  }
  const portees = porte.slice(de, a + 1).filter(Boolean).length;
  if (a < de || (a - de + 1) * COL < RETOMBEE.longMin || portees < (a - de + 1) * 0.4) return rien('court');
  const dedans = (p: PointDuHaut) => colDe(p.u) >= de && colDe(p.u) <= a;

  // Le mur de RoomPlan est un peu de travers : la face se redresse avant qu'on la juge plate.
  const plan = bande.filter((p) => dedans(p) && Math.abs(p.w - face) < 0.06 + 2 * jeu);
  const mu = plan.reduce((s, p) => s + p.u, 0) / plan.length;
  const [sxy, sxx] = plan.reduce(([x, y], p) => [x + (p.u - mu) * (p.w - face), y + (p.u - mu) ** 2], [0, 1e-9]);
  const pente = Math.max(-0.02, Math.min(0.02, sxy / sxx));
  const droit = plan.map((p) => p.w - pente * (p.u - mu));
  const avance = mediane(droit);
  const plis = mediane(droit.map((w) => Math.abs(w - avance)));

  // LE DESSOUS : couché, entre le mur et la face, à la même hauteur partout.
  const sous = juges.filter((p) => p.quoi === 3).filter((p) => dedans(p) && p.w > 0.02 && p.w < avance + 0.02 && p.v < plafond - RETOMBEE.hautMin + 0.02 && p.v > plafond - RETOMBEE.hautMax - 0.03);
  const fond = tas(sous.map((p) => p.v), 0.02 + jeu);
  const plat = sous.filter((p) => Math.abs(p.v - fond.x) < 0.03 + 2 * jeu);
  const colsDuDessous = new Set(plat.map((p) => colDe(p.u))).size;
  if (plat.length < 12 || colsDuDessous < Math.max(4, (a - de + 1) * 0.25) || plat.length < sous.length * 0.6) {
    return plis > 0.008 + jeu ? rien('plis') : { ...rien('sansDessous'), face: { de: de * COL, a: Math.min(longueur, (a + 1) * COL), avance } };
  }
  /*
    PLEIN, OU CREUX COMME UNE CANTONNIÈRE. Un dessous de coffre se voit sur toute sa
    profondeur, et il est de niveau. Sous une cantonnière l'iPhone devine une surface
    entre son bas et le mur derrière elle : elle suit le regard et remonte vers le mur,
    ou ne tient qu'au bord. Un bandeau va parfois d'un angle à l'autre, lui aussi : les
    mêmes preuves, avec un peu plus de place aux rideaux qui cachent le fond du dessous.
  */
  const rangs = Math.max(1, Math.floor((avance - 0.02) / 0.03));
  const vus = new Set(plat.map((p) => Math.min(rangs - 1, Math.floor((p.w - 0.02) / 0.03)))).size;
  const large = sous.filter((p) => Math.abs(p.v - fond.x) < 0.07 + 2 * jeu);
  const [mw, mv] = [large.reduce((s, p) => s + p.w, 0) / large.length, large.reduce((s, p) => s + p.v, 0) / large.length];
  const [wv, ww] = large.reduce(([x, y], p) => [x + (p.w - mw) * (p.v - mv), y + (p.w - mw) ** 2], [0, 1e-9]);
  const niveau = wv / ww;
  /*
    PLEIN : son dessous rend autant de points que sa face, à surface égale. Ce que
    l'iPhone devine au bord d'une cantonnière en rend deux à trois fois moins. Compté
    sur la moitié la mieux vue : des rideaux ouverts cachent le reste.
  */
  const parTranche = (ps: readonly PointDuHaut[]) => {
    const n = new Array<number>(a - de + 1).fill(0);
    for (const p of ps) n[colDe(p.u) - de]++;
    return n;
  };
  const moitie = Math.ceil((a - de + 1) / 2);
  const plein = parTranche(plat).sort((x, y) => y - x).slice(0, moitie).reduce((x, y) => x + y, 0) / (((plan.length * moitie) / (a - de + 1)) * avance);
  const tremble = tremblement(large);
  const auPlafond = couches.filter((p) => dedans(p) && p.w > avance + 0.08 && Math.abs(p.v - plafond) < 0.07);
  const deTrop = Math.sqrt(Math.max(0, tremble ** 2 - (auPlafond.length < 60 ? 0 : tremblement(auPlafond)) ** 2));
  preuves = {
    etale, tremble, deTrop, niveau, plis, avance, hauteur: plafond - fond.x, vus: vus / rangs, dessous: plat.length, face: plan.length, plein,
    milieu: mediane(plat.map((p) => p.w)) / avance, large: (a - de + 1) * COL,
  };
  const deBout = (de === 0 || vide.slice(0, de).every(Boolean)) && (a === cols - 1 || vide.slice(a + 1).every(Boolean));
  if (agite) {
    // Une face en deux exemplaires n'est pas un rideau : lui n'a pas de dessous, et c'est le dessous qui décide.
    if (plis > BROUILLE.plis) return rien('plis');
    /*
      Un relevé qui s'étale ne dit plus rien par son tremblement : tout tremble. Mais un
      vrai dessous reste de niveau, plein, et vu jusqu'au fond ; sous une cantonnière,
      ce que l'iPhone devine remonte vers le mur, et en rend trois fois moins.
    */
    const parColonne = plat.length / (a - de + 1);
    if (plein < BROUILLE.plein || parColonne < BROUILLE.parColonne || niveau < -BROUILLE.niveau || niveau > 0.19 || preuves.milieu > BROUILLE.milieu) return rien('creux');
  } else {
    if (plis > 0.014) return rien('plis');
    if (vus < rangs * (deBout ? 0.6 : 0.85) || preuves.milieu > (deBout ? 0.8 : 0.68)) return rien('creux');
    if (plein < (deBout ? PLEIN.deBout : PLEIN.part) || plat.length < PLEIN.points || niveau < -0.06 || niveau > 0.12) return rien('creux');
    if (avance < FLOU.avance && tremble > FLOU.tremble && (deTrop > FLOU.deTrop || avance < FLOU.mince)) return rien('flou');
  }
  if (avance < NET.avance && !(bave !== undefined && bave <= NET.bave)) return rien('flou');
  const bas = fond.x;
  if ((bas > RETOMBEE.ecartDuBas || bas < -RETOMBEE.dansLaFace) && Math.abs(plafond) > AU_PLAFOND) return rien('decale');
  // Glissée, une corniche de dix centimètres a deux copies, et l'air d'un petit coffre.
  if (plafond - bas < (agite && avance < 0.15 ? 0.13 : RETOMBEE.hautMin) || avance < RETOMBEE.avanceSure) return rien('mince');
  // Un placard, un meuble plus haut : la même face continue sous ce dessous.
  const plusBas = juges.filter((p) => p.quoi === 0 && dedans(p) && Math.abs(p.w - pente * (p.u - mu) - avance) < 0.05 && p.v < bas - 0.08 && p.v > bas - 0.35);
  // Des rideaux pendus à l'aplomb de la face, eux, plissent.
  const [mb, colsPlusBas] = [mediane(plusBas.map((p) => p.w - pente * (p.u - mu))), new Set(plusBas.map((p) => colDe(p.u))).size];
  const plisPlusBas = mediane(plusBas.map((p) => Math.abs(p.w - pente * (p.u - mu) - mb)));
  if (colsPlusBas > (a - de + 1) * 0.5 && Math.abs(mb - avance) < 0.02 && plisPlusBas < Math.max(0.008, plis * 1.6)) return rien('descend');

  // Ses bouts, au point près ; jusqu'à l'angle quand rien de nu ne l'en sépare.
  const us = faces.filter((p) => dedans(p) && Math.abs(p.w - face) < 0.04 && p.v > bas).map((p) => p.u).sort((x, y) => x - y);
  let [t0, t1] = [us[Math.floor(us.length * 0.002)], us[Math.ceil(us.length * 0.998) - 1]];
  const nu = (i: number, j: number) => avancees.slice(Math.max(0, i), j).some((w) => w < face - 0.05);
  // Il tourne sur le mur d'à côté : l'angle est caché derrière lui, rien ne s'y voit.
  if (t0 < (vide.slice(0, de).every(Boolean) ? 0.6 : 0.35) && !nu(0, de)) t0 = 0;
  if (t1 > longueur - (vide.slice(a + 1).every(Boolean) ? 0.6 : 0.35) && !nu(a + 1, cols)) t1 = longueur;
  const murAMur = t0 === 0 && t1 === longueur;
  if (t1 - t0 < SEUL_MIN && !murAMur) return rien('court');
  return { etat: 'coffre', plafond, coffre: { de: t0, a: t1, avance, bas }, preuves };
}

/** Ce que RoomPlan a rendu contre ce mur : `u` le long de lui, `v` depuis son haut, `w` devant lui (m). */
export interface AutourDuMur {
  baies: [number, number][];
  /** Portes et passages, larges compris. */
  portes?: [number, number][];
  /** Les mêmes, toutes ensemble, et où est leur haut (m, depuis le haut du mur) ; absent des diagnostics d'avant. */
  ouvertures?: Ouverture[];
  objets: { u: [number, number]; v: [number, number]; w: number; cuisine: boolean }[];
}

/** `h` : le mur, là où il est ; `haut` : la hauteur de son haut dans le même repère. */
export function autourDuMur(
  h: { longueur: number; cote: number; place?: number[] }, haut: number, r: Pick<ScanResult, 'surfaces' | 'objects'>,
): AutourDuMur {
  const portes: [number, number][] = [];
  const ouvertures: Ouverture[] = [];
  const out: AutourDuMur = { baies: [], portes, ouvertures, objets: [] };
  if (!h.place) return out;
  const [cx, cz, ux, uz] = h.place;
  const situer = (t: number[], large: number, epais: number) => {
    const [dx, dz] = [t[12] - cx, t[14] - cz];
    const demi = (ex: number, ez: number) => (Math.abs(t[0] * ex + t[2] * ez) * large + Math.abs(t[8] * ex + t[10] * ez) * epais) / 2;
    const [u, w] = [dx * ux + dz * uz + h.longueur / 2, (dz * ux - dx * uz) * h.cote];
    const [du, dw] = [demi(ux, uz), demi(-uz, ux)];
    return { u: [u - du, u + du] as [number, number], w, dw };
  };
  for (const s of r.surfaces ?? []) {
    if (s.type === 'wall' || !s.transform) continue;
    const p = situer(s.transform, s.length, 0);
    if (Math.abs(p.w) >= 0.35 || p.dw >= 0.15) continue;
    (s.type === 'window' ? out.baies : portes).push(p.u);
    ouvertures.push({ u: p.u, haut: s.transform[13] + s.height / 2 - haut, fenetre: s.type === 'window' });
  }
  for (const o of r.objects ?? []) {
    const p = situer(o.transform, o.width, o.depth);
    if (p.w + p.dw < 0.02 || p.w - p.dw > 0.45) continue;
    const v = o.transform[13] - haut;
    out.objets.push({ u: p.u, v: [v - o.height / 2, v + o.height / 2], w: p.w + p.dw, cuisine: /stove|oven|sink|dishwasher|refrigerator/i.test(o.category) });
  }
  return out;
}

/** Un meuble haut ne descend pas à un mètre vingt sous le dessous d'un coffre ; une armoire, si. */
const DU_SOL = 1.2;
/**
 * UN MEUBLE HAUT DE CUISINE va parfois d'un angle à l'autre et monte au plafond : sa
 * forme est celle d'un coffre. RoomPlan le déclare souvent, et ce qui est déjà un
 * meuble n'est pas un coffre. À défaut : aucune baie dessous, et une cuisine sous lui. Ses
 * cotes, elles, sont jugées avec la boîte (`COTES`, dans `coffreDuMur`).
 */
export function estUnMeubleHaut({ coffre: c, plafond }: Pick<HautDeMur, 'coffre' | 'plafond'>, autour: AutourDuMur): boolean {
  if (!c || plafond === undefined) return false;
  const commun = ([g, d]: [number, number]) => Math.max(0, Math.min(d, c.a) - Math.max(g, c.de));
  const surBaie = autour.baies.some((b) => commun(b) > Math.min(0.4, (b[1] - b[0]) * 0.6));
  // Au-dessus d'une baie, ce qui part du sol est une armoire : que RoomPlan l'ait dite trop haute n'ôte pas le coffre.
  const dedans = autour.objets.filter((o) => o.v[1] > (c.bas + plafond) / 2 && !(surBaie && o.v[0] < c.bas - DU_SOL));
  if (dedans.reduce((s, o) => s + commun(o.u), 0) > (c.a - c.de) * 0.35) return true;
  const cuisine = autour.objets.some((o) => o.cuisine && commun(o.u) > 0.3);
  return cuisine && !surBaie && c.avance > 0.24;
}

const sansFace = ({ face: _, auLoin: __, ...l }: Lu) => l;

/** La hauteur du haut de ce mur : par son nom ; par sa place, quand la réunion des passages l'a renommé. `NaN` : introuvable. */
function hautAuReleve(d: DessusDeMur, r: Pick<ScanResult, 'surfaces'>): number {
  const murs = (r.surfaces ?? []).filter((s) => s.type === 'wall' && s.transform);
  const [cx, cz, ux, uz] = d.place ?? [NaN, NaN, NaN, NaN];
  const mur = murs.find((s) => s.id === d.id) ?? murs.find((s) => {
    const t = s.transform!;
    const [dx, dz] = [t[12] - cx, t[14] - cz];
    return Math.abs(t[0] * ux + t[2] * uz) > 0.985 && Math.abs(dz * ux - dx * uz) < 0.25
      && Math.abs(dx * ux + dz * uz) < d.longueur / 2;
  });
  return mur ? mur.transform![13] - mur.height / 2 + d.hauteur : NaN;
}

/**
 * Un haut de mur tel que le lecteur l'a reçu, avec ce que RoomPlan met autour : de
 * quoi le relire à l'identique. `lu` : ce que l'iPhone en a dit, même quand rien ne
 * se pose (`COFFRES_LUS`) ; absent des diagnostics d'avant.
 */
export type HautARejouer = DessusDeMur & { autour: AutourDuMur; lu?: VerdictDuHaut };
/** Les premiers sont les murs arrêtés trop bas (`arretesTropBas`, côté natif) : ceux qu'il faut pouvoir relire. */
const A_REJOUER = 6;
export const hautsARejouer = (r: ScanResult): HautARejouer[] =>
  (r.dessusDesMurs ?? []).slice(0, A_REJOUER).map((d) => {
    const autour = autourDuMur(d, hautAuReleve(d, r), r);
    return { ...d, autour, lu: jugerLeHaut(d, autour) };
  });

/** Un diagnostic d'avant ne dit pas où est le haut des baies : on sait au moins où elles sont. */
export const ouverturesDe = (a: AutourDuMur): Ouverture[] => a.ouvertures ?? [
  ...a.baies.map((u) => ({ u, haut: undefined, fenetre: true })), ...(a.portes ?? []).map((u) => ({ u, haut: undefined, fenetre: false })),
];

export type VerdictDuHaut = Omit<HautDeMur, 'mur' | 'longueur' | 'cote' | 'place'> & { refuse?: HautDeMur['coffre'] };
/** Un mur, jugé. `refuse` : la boîte mesurée, puis écartée parce que c'est un meuble. */
export function jugerLeHaut(d: DessusDeMur, autour: AutourDuMur): VerdictDuHaut {
  const lu: VerdictDuHaut = sansFace(lireLeDessus(deplierLeHaut(d.points), d.longueur, d.bave, ouverturesDe(autour)));
  if (!lu.coffre || !estUnMeubleHaut(lu, autour)) return lu;
  const { coffre, ...reste } = lu;
  return { ...reste, etat: 'plafond', raison: 'meuble', refuse: coffre };
}

const sansRefus = ({ refuse: _, ...lu }: VerdictDuHaut) => lu;

/** Les hauts de murs d'un relevé, lus ; leurs points ne vont pas plus loin. */
export function avecLesHautsDesMurs(r: ScanResult): ScanResult {
  if (!r.dessusDesMurs) return r;
  const { dessusDesMurs, ...reste } = r;
  const hautsDesMurs = dessusDesMurs.map((d: DessusDeMur): HautDeMur => {
    const lu = sansRefus(jugerLeHaut(d, autourDuMur(d, hautAuReleve(d, r), r)));
    const tranches = faceVue(deplierLeHaut(d.points), d.longueur);
    return { mur: d.id, longueur: d.longueur, cote: d.cote, ...(d.place ? { place: d.place } : {}), ...(tranches ? { tranches } : {}), ...lu };
  });
  return { ...reste, hautsDesMurs };
}

// ------------------------------------------------------------ au plan

const long = (w: { a: Pt; b: Pt }) => Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
const sommet = (w: WallSeg) => w.yCenter + w.height / 2;
const pied = (w: WallSeg) => w.yCenter - w.height / 2;

/**
 * Où tombe une lecture le long de ce mur : ses bouts, en mètres depuis `a`, et à
 * combien elle est de lui. `null` : ce n'est pas lui. `brut` ramène un point du
 * plan dans le repère du scan, où la lecture a été faite.
 */
function placeSur(w: WallSeg, h: HautDeMur, brut: (p: Pt) => Pt, loin: number): { t0: number; t1: number; d: number; meme: boolean; sens: 1 | -1 } | null {
  const L = long(w);
  if (!h.place || w.type !== 'wall' || L < 0.3) return null;
  const [cx, cz, ux, uz] = h.place;
  const [a, b] = [brut(w.a), brut(w.b)];
  const e = { x: (b.x - a.x) / L, z: (b.z - a.z) / L };
  const cos = e.x * ux + e.z * uz;
  if (Math.abs(cos) < 0.985) return null;
  const c = { x: cx - a.x, z: cz - a.z };
  const d = Math.abs(c.z * e.x - c.x * e.z);
  const tm = c.x * e.x + c.z * e.z;
  if (d > loin || tm < -0.2 || tm > L + 0.2) return null;
  // La normale vers la pièce, dite du côté de CE mur.
  const cote = (uz * e.z + ux * e.x) * h.cote;
  return { t0: tm - h.longueur / 2, t1: tm + h.longueur / 2, d, meme: cos > 0, sens: cote > 0 ? 1 : -1 };
}

/** Le plafond vu devant ce mur, dans la carte du maillage : sa hauteur s'il est plat, `pente` sinon, `null` si l'on n'en sait rien. */
function dansLaCarte(w: WallSeg, v: VolumeReleve): number | 'pente' | null {
  const L = long(w);
  const e = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  let mieux: number | 'pente' | null = null;
  for (const s of [1, -1]) {
    const rangs = [0.8, 1.05, 1.3].map((d) => {
      const vus: number[] = [];
      for (let t = 0.2; t < L - 0.1; t += v.pas) {
        const [c, r] = [Math.floor((w.a.x + e.x * t - e.z * s * d - v.minX) / v.pas), Math.floor((w.a.z + e.z * t + e.x * s * d - v.minZ) / v.pas)];
        const h = c < 0 || r < 0 || c >= v.cols || r >= v.rows ? 0 : v.plafond[r * v.cols + c] ?? 0;
        if (h > 0) vus.push(h / 100);
      }
      return vus.length >= Math.max(3, (L / v.pas) * 0.5) ? mediane(vus) : NaN;
    });
    if (rangs.some(Number.isNaN)) continue;
    const plat = Math.max(...rangs) - Math.min(...rangs) < 0.05;
    // Deux pièces de part et d'autre : la plus basse des deux ne monte pas le mur à tort.
    const lu = plat ? mediane(rangs) : 'pente' as const;
    if (mieux === null || lu === 'pente' || (mieux !== 'pente' && lu < mieux)) mieux = lu;
  }
  return mieux;
}

/** Le voisin d'angle : son bout touche celui-ci, ou il passe là. */
function voisinDe(murs: readonly WallSeg[], w: WallSeg, p: Pt): WallSeg | null {
  const L = long(w);
  let [mieux, loin]: [WallSeg | null, number] = [null, 0.35];
  for (const x of murs) {
    const lx = long(x);
    if (x === w || lx < 0.2) continue;
    // Le prolongement du même mur n'est pas un voisin d'angle.
    if (Math.abs(((x.b.x - x.a.x) * (w.b.x - w.a.x) + (x.b.z - x.a.z) * (w.b.z - w.a.z)) / (lx * L)) > 0.94) continue;
    const t = Math.max(0, Math.min(1, ((p.x - x.a.x) * (x.b.x - x.a.x) + (p.z - x.a.z) * (x.b.z - x.a.z)) / (lx * lx)));
    const d = Math.hypot(p.x - x.a.x - (x.b.x - x.a.x) * t, p.z - x.a.z - (x.b.z - x.a.z) * t);
    if (d < loin) [mieux, loin] = [x, d];
  }
  return mieux;
}

/**
 * UN MUR DU POURTOUR, OU AU MILIEU DE LA PIÈCE ? Au milieu s'il y a des murs de ses deux
 * côtés, droit devant lui ; ou s'il finit dans le vide, ou au beau milieu d'un autre mur.
 * RoomPlan ne coupe un mur trop bas que là où quelque chose le cache ; une cloison
 * voulue basse, elle, a la pièce de part et d'autre.
 *
 * UN BOUT DANS LE VIDE NE PROUVE RIEN SEUL : RoomPlan manque aussi des murs. Sans un
 * seul mur derrière lui, sur sa longueur, c'est lui qui ferme la pièce.
 */
function dansLaPiece(w: WallSeg, murs: readonly WallSeg[]): boolean {
  const L = long(w);
  const e = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  const chez = (p: Pt) => ({ t: (p.x - w.a.x) * e.x + (p.z - w.a.z) * e.z, d: (p.z - w.a.z) * e.x - (p.x - w.a.x) * e.z });
  const autres = murs.filter((x) => x !== w && long(x) > 0.2).map((x) => [chez(x.a), chez(x.b)] as const);
  const derriere = (sens: 1 | -1) => autres.some(([a, b]) => Math.max(a.d * sens, b.d * sens) > 0.35 && Math.max(a.t, b.t) > -0.35 && Math.min(a.t, b.t) < L + 0.35);
  if (!derriere(1) || !derriere(-1)) return false;
  const face = (sens: 1 | -1) => [0.25, 0.5, 0.75].filter((k) => autres.some(([a, b]) => {
    if (Math.abs(a.t - b.t) < 0.05 || (k * L - a.t) * (k * L - b.t) > 0) return false;
    return (a.d + ((b.d - a.d) * (k * L - a.t)) / (b.t - a.t)) * sens > 0.3;
  })).length >= 2;
  if (face(1) && face(-1)) return true;
  return [w.a, w.b].some((p) => {
    const bout = chez(p).t;
    const ici = autres.filter(([a, b]) => Math.min(a.t, b.t) < bout + 0.35 && Math.max(a.t, b.t) > bout - 0.35 && Math.min(a.d, b.d) < 0.35 && Math.max(a.d, b.d) > -0.35);
    return ici.length === 0 || (ici.some(([a, b]) => Math.max(a.d, b.d) > 0.35) && ici.some(([a, b]) => Math.min(a.d, b.d) < -0.35));
  });
}

const murDe = (h: HautDeMur, murs: readonly WallSeg[]) => murs.find((x) => x.id === h.mur) ?? murs.find((x) => placeSur(x, h, (p) => p, 0.12) !== null);

/**
 * UN MUR NE TRAVERSE PAS SON PLAFOND, et une pièce n'en a qu'un, sauf preuve contraire.
 *
 * Deux façons de le savoir. On l'a VU passer sous le haut du mur (`plafondSousLeHaut`) :
 * il descend là, à la hauteur exacte de ses voisins quand ils s'y arrêtent aussi. Ou on ne
 * l'a pas vu devant lui, mais un voisin d'angle l'a, à plat, jusque dans leur coin, et
 * tous les autres murs s'arrêtent à cette hauteur-là : il n'est pas seul à monter.
 * Un pignon a ses voisins en pente, ou jamais lus ; une double hauteur, un voisin haut.
 */
function mursTropHauts(segments: readonly WallSeg[], hauts: readonly HautDeMur[], pieces: ReadonlyMap<string, number>): Map<string, number> {
  const out = new Map<string, number>();
  const murs = segments.filter((s) => s.type === 'wall' && long(s) > 0.2);
  const lus = new Map<WallSeg, HautDeMur>();
  for (const h of hauts) {
    const w = murDe(h, murs);
    if (w && !lus.has(w)) lus.set(w, h);
  }
  const MIN = 1.9;
  for (const w of murs) {
    const h = lus.get(w);
    const autres = murs.filter((x) => x !== w && pieces.get(x.id) === pieces.get(w.id));
    if (h?.descend !== undefined && h.descend > ARASE - 0.01) {
      const H = sommet(w) - h.descend;
      if (H - pied(w) < MIN) continue;
      const pres = autres.filter((x) => lus.get(x)?.descend === undefined && Math.abs(sommet(x) - H) < 0.07).map(sommet);
      out.set(w.id, pres.length >= 2 ? mediane(pres) : H);
      continue;
    }
    if (h && h.etat !== 'pasVu') continue;
    const [g, d] = [voisinDe(autres, w, w.a), voisinDe(autres, w, w.b)];
    if (!g || !d || g === d || Math.abs(sommet(g) - sommet(d)) > 0.03) continue;
    const H = (sommet(g) + sommet(d)) / 2;
    const aPlat = (x: WallSeg) => { const l = lus.get(x); return l !== undefined && (l.etat === 'plafond' || l.etat === 'coffre') && Math.abs(l.plafond ?? 1) < 0.06; };
    if (sommet(w) - H < 0.04 || sommet(w) - H > MONTE.max || H - pied(w) < MIN || (!aPlat(g) && !aPlat(d)) || [g, d].some((x) => lus.get(x)?.etat === 'pente')) continue;
    if (autres.every((x) => sommet(x) < H + 0.04)) out.set(w.id, H);
  }
  return out;
}

/**
 * AUCUN MUR NE LAISSE DE VIDE SOUS UN PLAFOND PLAT.
 *
 * La profondeur d'abord : elle a vu le plafond au-dessus du mur, ou un rampant.
 * Puis la carte du maillage. À défaut, l'angle : un mur dont le voisin monte plus
 * haut jusqu'à leur coin commun y monte aussi — sauf deux murs bas face à face,
 * les deux pieds d'un comble. Un garde-corps, une paroi de douche qui finit dans
 * le vide, une double hauteur ne bougent pas.
 *
 * `pieces` : la pièce qui a rendu chaque mur, quand le scan en compte plusieurs.
 */
export function mursAuPlafond(
  releves: readonly WallSeg[],
  r: Pick<ScanResult, 'hautsDesMurs' | 'maillage'>,
  pieces: ReadonlyMap<string, number> = new Map(),
): WallSeg[] {
  const rabattus = mursTropHauts(releves, r.hautsDesMurs ?? [], pieces);
  const segments = rabattus.size === 0 ? releves : releves.map((s) => {
    const H = rabattus.get(s.id);
    return H === undefined ? s : { ...s, height: H - pied(s), yCenter: (H + pied(s)) / 2 };
  });
  const murs = segments.filter((s) => s.type === 'wall' && long(s) > 0.2);
  if (murs.length < 2) return [...segments];
  const memePiece = (w: WallSeg) => murs.filter((x) => pieces.get(x.id) === pieces.get(w.id));
  const porte = (w: WallSeg, quoi: (o: WallSeg) => boolean) => {
    const L = long(w);
    return segments.some((o) => {
      if (!quoi(o)) return false;
      const m = { x: (o.a.x + o.b.x) / 2 - w.a.x, z: (o.a.z + o.b.z) / 2 - w.a.z };
      const [t, d] = [(m.x * (w.b.x - w.a.x) + m.z * (w.b.z - w.a.z)) / L, Math.abs(m.z * (w.b.x - w.a.x) - m.x * (w.b.z - w.a.z)) / L];
      return d < 0.25 && t > 0 && t < L;
    });
  };
  /** Une fenêtre dans ce mur ; la nuit, une baie vitrée se lit « porte » : à partir de `large`, elle compte. */
  const baieDe = (w: WallSeg, large = Infinity) => porte(w, (o) => o.type === 'window' || (o.type === 'door' && long(o) >= large));
  const auMilieu = (w: WallSeg) => dansLaPiece(w, memePiece(w));
  /**
   * CE QU'UN DOUTE LAISSE BAS. Ce qui dépasse le mur ne touche pas le plafond, ou rien ne le
   * dépasse : au pourtour, un mur et son armoire ; au milieu de la pièce, une cloison et ce
   * qu'on y a mis. Jamais un mur qui porte une porte, ni plus haut qu'on n'arrête une cloison.
   */
  const basse = (w: WallSeg) => w.height <= CLOISON_MAX && !porte(w, (o) => o.type === 'door') && auMilieu(w);
  const haut = new Map(murs.map((w) => [w, sommet(w)]));
  /** Ce qu'on a vu au-dessus : la profondeur, ou la carte. Ceux-là ne se devinent plus. */
  const vus = new Set<WallSeg>();
  const aDefaut = new Map<WallSeg, number>();
  /** Une cloison, pour autant qu'on sache : elle reste où RoomPlan l'a mise, et la carte n'y change rien ; un plafond passe aussi au-dessus d'une cloison. */
  const enDoute = new Set<WallSeg>();
  /** Pas un bout de paroi ni de claustra : plus haut qu'eux, ou suivi au-dessus de la coupe. Sauf si l'on a vu un plafond à sa hauteur. */
  const coupes = new Set(murs.filter((w) => w.height > PAROI_MAX));
  for (const w of murs) if (rabattus.has(w.id)) vus.add(w);
  for (const h of r.hautsDesMurs ?? []) {
    const w = murDe(h, murs);
    if (!w || vus.has(w) || enDoute.has(w)) continue;
    if (h.suit) coupes.add(w);
    if (h.plafond !== undefined && Math.abs(h.plafond) < ARASE) coupes.delete(w);
    if (h.doute && basse(w)) {
      enDoute.add(w);
      continue;
    }
    // Un plafond, et rien pour dire ce qui l'en sépare : aux voisins de répondre. Ouvert (`0`), plus personne ne le monte.
    if (h.monte === undefined && h.etat !== 'pente') continue;
    // Une vitre ne rend rien, pas plus que le vide : sous une baie du pourtour, l'ouvert ne se croit pas.
    if (h.monte === 0 && h.plafond !== undefined && h.plafond >= REMPLI.depuis && h.plafond <= MONTE.max && baieDe(w, 1.1) && !auMilieu(w)) continue;
    // Un mur ne dépasse pas son plafond : ce qu'on a lu là est le dessous d'un coffre, et le mur est caché derrière.
    if (h.monte === 0 && h.plafond !== undefined && h.plafond < -ARASE && !auMilieu(w)) continue;
    // Lu sur trop peu de plafond : les voisins d'abord, et cette hauteur-là s'ils n'ont rien à dire.
    if (h.etat === 'pasVu') {
      if (h.monte !== undefined) aDefaut.set(w, sommet(w) + h.monte);
      continue;
    }
    vus.add(w);
    if (h.monte !== undefined && h.monte > 0.03) haut.set(w, sommet(w) + h.monte);
  }
  const leHautDesMurs = Math.max(...murs.map(sommet));
  const volume = r.maillage?.volume;
  if (volume) {
    for (const w of murs) {
      if (vus.has(w) || enDoute.has(w) || w.height < 1.6 || long(w) < 0.6 || sommet(w) > leHautDesMurs - 0.03) continue;
      const lu = dansLaCarte(w, volume);
      if (lu === null) continue;
      vus.add(w);
      const H = lu === 'pente' ? 0 : pied(w) + lu;
      if (H > sommet(w) + 0.04 && H <= sommet(w) + 0.9) haut.set(w, H);
    }
  }
  const enFace = (w: WallSeg, autres: readonly WallSeg[]) => {
    const L = long(w);
    const e = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    return autres.some((x) => {
      if (x === w || vus.has(x) || enDoute.has(x) || Math.abs(sommet(x) - sommet(w)) > 0.06) return false;
      const lx = long(x);
      if (Math.abs(((x.b.x - x.a.x) * e.x + (x.b.z - x.a.z) * e.z) / lx) < 0.94) return false;
      const m = { x: (x.a.x + x.b.x) / 2 - w.a.x, z: (x.a.z + x.b.z) / 2 - w.a.z };
      const [t, d] = [m.x * e.x + m.z * e.z, Math.abs(m.z * e.x - m.x * e.z)];
      return d > 1 && d < 8 && t > 0 && t < L;
    });
  };
  /**
   * COUPÉS D'UN MÊME TRAIT. Un coffre qui tourne dans l'angle, et RoomPlan arrête les deux
   * murs à la même hauteur, au centimètre. On a vu monter celui d'à côté : celui-ci monte
   * aussi, même en doute, même un bout dans le vide. Une cloison voulue basse n'a aucune
   * raison de s'arrêter juste là.
   */
  const memeTrait = (w: WallSeg, x: WallSeg) => vus.has(x) && haut.get(x)! > sommet(x) + 0.03 && Math.abs(sommet(x) - sommet(w)) < 0.01;
  // De proche en proche : un mur qui vient de monter fait monter le suivant.
  const parLesVoisins = () => {
    for (let tour = 0; tour < 4; tour++) {
      let bouge = false;
      for (const w of murs) {
        if (vus.has(w) || w.height < 1.9) continue;
        const autres = memePiece(w);
        const voisins = [voisinDe(autres, w, w.a), voisinDe(autres, w, w.b)];
        const attaches = voisins.filter((x): x is WallSeg => x !== null);
        const ici = haut.get(w)!;
        const mesure = autres.some((x) => vus.has(x) && haut.get(x)! > sommet(x) + 0.03);
        // Un bout libre : une paroi de douche, un claustra. Il ne monte que de peu, et vers un plafond qu'on a vu ;
        // ou jusqu'au voisin coupé du même trait ; ou si l'on sait que RoomPlan l'a coupé.
        const coupe = attaches.some((x) => memeTrait(w, x));
        if (attaches.length === 0 || (attaches.length === 1 && !baieDe(w) && !coupe && !coupes.has(w) && !(mesure && attaches.every((x) => haut.get(x)! - ici < 0.12)))) continue;
        if (enDoute.has(w) && !coupe) continue;
        const H = Math.max(...attaches.map((x) => haut.get(x)!).filter((y) => y - ici > 0.03 && y - sommet(w) <= MONTE.max), -Infinity);
        if (!Number.isFinite(H) || (!mesure && enFace(w, autres))) continue;
        haut.set(w, H);
        bouge = true;
      }
      if (!bouge) break;
    }
  };
  parLesVoisins();
  const restes = [...aDefaut].filter(([w, H]) => haut.get(w)! < sommet(w) + 0.03 && H > sommet(w) + 0.03);
  for (const [w, H] of restes) haut.set(w, H);
  if (restes.length > 0) parLesVoisins();
  return segments.map((s) => {
    const H = haut.get(s);
    if (H === undefined || H <= sommet(s) + 0.005) return s;
    return { ...s, height: H - pied(s), yCenter: (H + pied(s)) / 2 };
  });
}

/**
 * Les baies que couvre un volume mesuré n'ont pas, en plus, leur coffre à elles ; et la
 * hauteur de son dessous, où elles s'arrêtent. `releves` : les murs tels que RoomPlan les a rendus.
 */
export function baiesSousUnVolume(baies: readonly WallSeg[], hauts: readonly HautDeMur[] | undefined, releves: readonly WallSeg[] = []): Map<string, number> {
  const out = new Map<string, number>();
  if (!COFFRES_LUS.poser) return out;
  const murs = releves.filter((w) => w.type === 'wall');
  for (const h of hauts ?? []) {
    if (!h.coffre || !h.place) continue;
    const [cx, cz, ux, uz] = h.place;
    const mur = murDe(h, murs);
    for (const o of baies) {
      if (o.type === 'wall') continue;
      const m = { x: (o.a.x + o.b.x) / 2 - cx, z: (o.a.z + o.b.z) / 2 - cz };
      const [u, d] = [m.x * ux + m.z * uz + h.longueur / 2, Math.abs(m.z * ux - m.x * uz)];
      if (d < 0.25 && u > h.coffre.de && u < h.coffre.a) out.set(o.id, mur ? sommet(mur) + h.coffre.bas : Infinity);
    }
  }
  return out;
}

/** Un volume mesuré, sur le mur du plan qui le porte. Mètres, depuis son bout `a` ; `plafond` : au-dessus du sol. */
export interface VolumePose { mur: WallSeg; t0: number; t1: number; profondeur: number; retombee: number; plafond: number; sens: 1 | -1; surBaie: boolean }

export function volumesPoses(hauts: readonly HautDeMur[] | undefined, murs: readonly WallSeg[], brut: (p: Pt) => Pt, sol: number): VolumePose[] {
  const out: VolumePose[] = [];
  if (!COFFRES_LUS.poser) return out;
  for (const h of hauts ?? []) {
    if (!h.coffre || h.plafond === undefined) continue;
    const { de, a, avance, bas } = h.coffre;
    let mieux: { w: WallSeg; t0: number; t1: number; d: number; sens: 1 | -1 } | null = null;
    for (const w of murs) {
      const p = placeSur(w, h, brut, 0.4);
      if (!p || (mieux && p.d >= mieux.d)) continue;
      const [t0, t1] = p.meme ? [p.t0 + de, p.t0 + a] : [p.t1 - a, p.t1 - de];
      mieux = { w, t0, t1, d: p.d, sens: p.sens };
    }
    if (!mieux) continue;
    const L = long(mieux.w);
    // D'un angle à l'autre : jusqu'aux angles du plan, que la logique de construction a pu déplacer.
    const [g, d] = [de === 0, a === h.longueur];
    const auDebut = mieux.t0 < 0.05 || (Math.abs(mieux.t0) < 0.25 && (g || d));
    const aLaFin = mieux.t1 > L - 0.05 || (Math.abs(mieux.t1 - L) < 0.25 && (g || d));
    const [t0, t1] = [auDebut ? 0 : mieux.t0, aLaFin ? L : mieux.t1];
    if (t1 - t0 < 0.3) continue;
    out.push({ mur: mieux.w, t0, t1, sens: mieux.sens, profondeur: Math.round(avance * 100) / 100, retombee: Math.round((h.plafond - bas) * 100) / 100, plafond: sommet(mieux.w) - sol, surBaie: h.surBaie === true });
  }
  return out;
}
